from uuid import UUID

from django.db.models import Q, QuerySet, Subquery

from apps.accounts.models import TeamMembership, User
from apps.leases.models import Lease, Tenant
from apps.leases.selectors.lease_selector import LeaseSelector
from apps.properties.models import Property
from apps.properties.selectors.property_selector import PropertySelector
from common.constants import UserRole
from common.permissions import has_role


def tenant_name_search(value: str, *, user_lookup: str) -> Q:
    query = Q()
    for token in value.split():
        query &= (
            Q(**{f"{user_lookup}__first_name__icontains": token})
            | Q(**{f"{user_lookup}__last_name__icontains": token})
            | Q(**{f"{user_lookup}__email__icontains": token})
        )
    return query


class FinanceAccessSelector:
    @staticmethod
    def get_accessible_properties(*, user: User) -> QuerySet[Property]:
        if has_role(user, (UserRole.ACCOUNTANT,)):
            owner_ids = TeamMembership.objects.filter(
                user=user,
                is_active=True,
                owner__role=UserRole.OWNER,
                owner__is_active=True,
            ).values("owner_id")
            return Property.objects.filter(owner_id__in=Subquery(owner_ids))
        return PropertySelector.get_queryset(user)

    @classmethod
    def get_accessible_leases(cls, *, user: User) -> QuerySet[Lease]:
        if has_role(user, (UserRole.ACCOUNTANT,)):
            return Lease.objects.filter(
                unit__property__in=cls.get_accessible_properties(user=user)
            )
        return LeaseSelector.get_queryset(user=user)

    @classmethod
    def get_accessible_tenants(cls, *, user: User) -> QuerySet[Tenant]:
        accessible_leases = cls.get_accessible_leases(user=user)
        inaccessible_leases = Lease.objects.exclude(pk__in=accessible_leases)
        return Tenant.objects.filter(
            leases__in=accessible_leases,
        ).exclude(
            leases__in=inaccessible_leases,
        ).distinct()

    @classmethod
    def user_can_manage_tenant(
        cls,
        *,
        user: User,
        tenant_id: UUID,
    ) -> bool:
        return cls.get_accessible_tenants(user=user).filter(pk=tenant_id).exists()

    @classmethod
    def scope_to_leases(
        cls,
        queryset: QuerySet,
        *,
        user: User,
        lease_lookup: str,
    ) -> QuerySet:
        return queryset.filter(
            **{f"{lease_lookup}__in": cls.get_accessible_leases(user=user)}
        )

    @classmethod
    def user_can_manage_lease(cls, *, user: User, lease: Lease) -> bool:
        if has_role(user, (UserRole.ACCOUNTANT,)):
            return cls.get_accessible_leases(user=user).filter(pk=lease.pk).exists()
        return PropertySelector.user_can_manage_property(
            user,
            lease.unit.property,
        )

