from datetime import datetime
from typing import Any
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.applications.models import RentalApplication
from apps.audit.services.audit_log_service import AuditContext, AuditLogService
from apps.properties.models import Unit
from apps.properties.selectors.property_selector import PropertySelector
from common.constants import (
    ApplicationStatus,
    AuditAction,
    ListingStatus,
    PropertyStatus,
    UnitStatus,
)
from common.exceptions import ConflictErrorResponse, PermissionDeniedResponse

from ..models import ACTIVE_LISTING_STATUSES, Listing


class ListingService:
    @staticmethod
    def create_listing(*, created_by: User, unit: Unit, **listing_data: Any) -> Listing:
        try:
            with transaction.atomic():
                locked_unit = (
                    Unit.objects.select_for_update()
                    .select_related("property")
                    .get(pk=unit.pk)
                )
                if not PropertySelector.user_can_manage_property(
                    created_by,
                    locked_unit.property,
                ):
                    raise PermissionDeniedResponse(
                        "You do not have permission to create listings for this property."
                    )
                if locked_unit.status != UnitStatus.AVAILABLE:
                    raise ConflictErrorResponse("Only available units can be listed.")
                if locked_unit.property.status == PropertyStatus.ARCHIVED:
                    raise ConflictErrorResponse(
                        "Archived properties cannot have listings."
                    )

                listing = Listing(
                    unit=locked_unit,
                    status=ListingStatus.DRAFT,
                    **listing_data,
                )
                ListingService._validate(listing)
                listing.save()
        except IntegrityError as exc:
            raise ConflictErrorResponse(
                "An active listing already exists for this unit."
            ) from exc
        return listing

    @staticmethod
    def publish_listing(
        listing: Listing,
        *,
        published_by: User | None = None,
        audit_context: AuditContext | None = None,
    ) -> Listing:
        with transaction.atomic():
            listing, unit = ListingService._lock_listing(listing)
            if listing.status not in (ListingStatus.DRAFT, ListingStatus.PAUSED):
                raise ConflictErrorResponse(
                    "Only draft or paused listings can be published."
                )
            if (
                listing.expires_at is not None
                and listing.expires_at <= timezone.now()
            ):
                raise ConflictErrorResponse(
                    "An expired listing cannot be published."
                )
            if unit.property.status == PropertyStatus.ARCHIVED:
                raise ConflictErrorResponse(
                    "Archived properties cannot have published listings."
                )
            if Listing.objects.filter(
                unit=unit,
                status__in=ACTIVE_LISTING_STATUSES,
            ).exclude(pk=listing.pk).exists():
                raise ConflictErrorResponse(
                    "This unit already has an active listing."
                )

            if listing.status == ListingStatus.DRAFT:
                if unit.status != UnitStatus.AVAILABLE:
                    raise ConflictErrorResponse(
                        "Only available units can be published."
                    )
                unit.status = UnitStatus.LISTED
                unit.save(update_fields=["status", "updated_at"])
            elif unit.status != UnitStatus.LISTED:
                raise ConflictErrorResponse(
                    "A paused listing must have a listed unit to be published."
                )

            old_status = listing.status
            listing.status = ListingStatus.PUBLISHED
            if listing.published_at is None:
                listing.published_at = timezone.now()
            listing.save(update_fields=["status", "published_at", "updated_at"])
            AuditLogService.log_action(
                user=published_by,
                action=AuditAction.LISTING_PUBLISHED,
                model_name="Listing",
                object_id=str(listing.pk),
                old_data={"status": old_status},
                new_data={"status": listing.status},
                context=audit_context,
            )
        return listing

    @staticmethod
    def pause_listing(listing: Listing) -> Listing:
        with transaction.atomic():
            listing, unit = ListingService._lock_listing(listing)
            if listing.status != ListingStatus.PUBLISHED:
                raise ConflictErrorResponse("Only published listings can be paused.")
            if unit.status != UnitStatus.LISTED:
                raise ConflictErrorResponse(
                    "A published listing must have a listed unit to be paused."
                )

            listing.status = ListingStatus.PAUSED
            listing.save(update_fields=["status", "updated_at"])
        return listing

    @staticmethod
    def close_listing(
        listing: Listing,
        *,
        closed_by: User | None = None,
        audit_context: AuditContext | None = None,
    ) -> Listing:
        with transaction.atomic():
            listing, unit = ListingService._lock_listing(listing)
            if listing.status != ListingStatus.PUBLISHED:
                raise ConflictErrorResponse("Only published listings can be closed.")
            if unit.status != UnitStatus.LISTED:
                raise ConflictErrorResponse(
                    "A published listing must have a listed unit to be closed."
                )

            listing.status = ListingStatus.CLOSED
            listing.save(update_fields=["status", "updated_at"])
            unit.status = UnitStatus.AVAILABLE
            unit.save(update_fields=["status", "updated_at"])
            AuditLogService.log_action(
                user=closed_by,
                action=AuditAction.LISTING_CLOSED,
                model_name="Listing",
                object_id=str(listing.pk),
                old_data={"status": ListingStatus.PUBLISHED},
                new_data={"status": listing.status},
                context=audit_context,
            )
        return listing

    @staticmethod
    def expire_listing(listing: Listing) -> Listing:
        with transaction.atomic():
            listing, unit = ListingService._lock_listing(listing)
            if listing.status not in ACTIVE_LISTING_STATUSES:
                raise ConflictErrorResponse(
                    "Only published or paused listings can be expired."
                )
            return ListingService._expire_locked_listing(listing, unit)

    @classmethod
    def expire_due_listings(
        cls,
        *,
        now: datetime | None = None,
    ) -> list[Listing]:
        expiration_time = now or timezone.now()
        listing_ids = list(
            Listing.objects.filter(
                status__in=ACTIVE_LISTING_STATUSES,
                expires_at__lte=expiration_time,
            )
            .order_by("pk")
            .values_list("pk", flat=True)
        )
        expired = []
        for listing_id in listing_ids:
            result = cls._expire_listing_if_due(
                listing_id=listing_id,
                now=expiration_time,
            )
            if result is not None:
                expired.append(result)
        return expired

    @classmethod
    def relist_listing(
        cls,
        listing: Listing,
        *,
        created_by: User,
    ) -> Listing:
        with transaction.atomic():
            listing, unit = cls._lock_listing(listing)
            if not PropertySelector.user_can_manage_property(
                created_by,
                unit.property,
            ):
                raise PermissionDeniedResponse(
                    "You do not have permission to relist this unit."
                )
            if listing.status not in (ListingStatus.CLOSED, ListingStatus.EXPIRED):
                raise ConflictErrorResponse(
                    "Only closed or expired listings can be relisted."
                )
            if unit.status != UnitStatus.AVAILABLE:
                raise ConflictErrorResponse(
                    "The unit must be available before it can be relisted."
                )
            if unit.property.status == PropertyStatus.ARCHIVED:
                raise ConflictErrorResponse(
                    "Archived properties cannot have listings."
                )
            if Listing.objects.filter(
                unit=unit,
                status__in=ACTIVE_LISTING_STATUSES,
            ).exists():
                raise ConflictErrorResponse(
                    "This unit already has an active listing."
                )

            existing_draft = Listing.objects.filter(
                unit=unit,
                status=ListingStatus.DRAFT,
            ).order_by("-created_at").first()
            if existing_draft is not None:
                return existing_draft

            draft = Listing(
                unit=unit,
                title=listing.title,
                description=listing.description,
                rent_amount=unit.rent_amount,
                deposit_amount=unit.deposit_amount,
                available_date=max(listing.available_date, timezone.localdate()),
                expires_at=None,
                status=ListingStatus.DRAFT,
            )
            cls._validate(draft)
            draft.save()
        return draft

    @classmethod
    def _expire_listing_if_due(
        cls,
        *,
        listing_id: UUID,
        now: datetime,
    ) -> Listing | None:
        with transaction.atomic():
            try:
                listing = Listing.objects.select_for_update().get(pk=listing_id)
            except Listing.DoesNotExist:
                return None
            if (
                listing.status not in ACTIVE_LISTING_STATUSES
                or listing.expires_at is None
                or listing.expires_at > now
            ):
                return None
            if RentalApplication.objects.filter(
                listing=listing,
                status__in=(
                    ApplicationStatus.SUBMITTED,
                    ApplicationStatus.UNDER_REVIEW,
                    ApplicationStatus.SCREENING,
                    ApplicationStatus.APPROVED,
                ),
            ).exists():
                return None
            unit = (
                Unit.objects.select_for_update()
                .select_related("property")
                .get(pk=listing.unit_id)
            )
            return cls._expire_locked_listing(listing, unit)

    @staticmethod
    def _expire_locked_listing(listing: Listing, unit: Unit) -> Listing:
        listing.status = ListingStatus.EXPIRED
        listing.save(update_fields=["status", "updated_at"])
        if unit.status == UnitStatus.LISTED:
            unit.status = UnitStatus.AVAILABLE
            unit.save(update_fields=["status", "updated_at"])
        return listing

    @staticmethod
    def _lock_listing(listing: Listing) -> tuple[Listing, Unit]:
        locked_listing = Listing.objects.select_for_update().get(pk=listing.pk)
        locked_unit = (
            Unit.objects.select_for_update()
            .select_related("property")
            .get(pk=locked_listing.unit_id)
        )
        return locked_listing, locked_unit

    @staticmethod
    def _validate(listing: Listing) -> None:
        try:
            listing.full_clean()
        except DjangoValidationError as exc:
            detail = exc.message_dict if hasattr(exc, "message_dict") else exc.messages
            raise ValidationError(detail) from exc
