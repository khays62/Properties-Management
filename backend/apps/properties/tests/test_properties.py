from decimal import Decimal

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.audit.models import AuditLog
from apps.accounts.models import PropertyAssignment, TeamMembership, User
from common.constants import AuditAction, PropertyStatus, UnitStatus, UserRole

from ..models import Property, Unit
from ..services.property_service import PropertyService
from ..services.unit_service import UnitService


class PropertyApiTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email="owner@example.com",
            password="test-password",
            role=UserRole.OWNER,
        )
        self.client.force_authenticate(self.owner)
        self.property = PropertyService.create_property(
            owner=self.owner,
            name="Harbor House",
            code="HARBOR-01",
            address="1 Harbor Road",
            city="Mogadishu",
            country="Somalia",
        )

    def property_payload(self, **overrides):
        payload = {
            "name": "Garden Court",
            "code": "GARDEN-01",
            "description": "Residential property",
            "address": "2 Garden Road",
            "city": "Mogadishu",
            "country": "Somalia",
        }
        payload.update(overrides)
        return payload

    def unit_payload(self, **overrides):
        payload = {
            "property": str(self.property.pk),
            "unit_number": "A-101",
            "floor": 1,
            "bedrooms": 2,
            "bathrooms": "1.50",
            "square_meters": "72.50",
            "rent_amount": "650.00",
            "deposit_amount": "650.00",
            "description": "Two-bedroom unit",
        }
        payload.update(overrides)
        return payload

    def test_property_creation(self):
        response = self.client.post(
            reverse("properties:property-list"),
            self.property_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        created_property = Property.objects.get(code="GARDEN-01")
        self.assertEqual(created_property.owner, self.owner)
        self.assertEqual(created_property.status, PropertyStatus.ACTIVE)

    def test_property_list_includes_unit_count_for_archive_availability(self):
        UnitService.create_unit(
            created_by=self.owner,
            property=self.property,
            unit_number="A-101",
            floor=1,
            bedrooms=2,
            bathrooms=Decimal("1.50"),
            square_meters=Decimal("72.50"),
            rent_amount=Decimal("650.00"),
            deposit_amount=Decimal("650.00"),
        )

        response = self.client.get(reverse("properties:property-list"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        property_data = response.data["results"][0]
        self.assertEqual(property_data["id"], str(self.property.pk))
        self.assertEqual(property_data["unit_count"], 1)

    def test_owner_assigns_property_manager_idempotently(self):
        manager = User.objects.create_user(
            email="manager@example.com",
            password="test-password",
            role=UserRole.PROPERTY_MANAGER,
        )
        url = reverse(
            "properties:property-assign-manager",
            kwargs={"pk": self.property.pk},
        )

        response = self.client.post(
            url,
            {"manager_email": manager.email},
            format="json",
        )
        repeated_response = self.client.post(
            url,
            {"manager_email": manager.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(repeated_response.status_code, status.HTTP_200_OK)
        self.assertEqual(str(response.data["manager"]), str(manager.pk))
        self.assertTrue(
            PropertyAssignment.objects.filter(
                property_id=self.property.pk,
                manager=manager,
                is_active=True,
            ).exists()
        )
        self.assertEqual(
            PropertyAssignment.objects.filter(
                property_id=self.property.pk,
                manager=manager,
            ).count(),
            1,
        )

    def test_owner_can_list_active_manager_options_outside_their_team(self):
        manager = User.objects.create_user(
            email="available-manager@example.com",
            password="test-password",
            first_name="Hodan",
            last_name="Manager",
            role=UserRole.PROPERTY_MANAGER,
        )
        User.objects.create_user(
            email="inactive-manager@example.com",
            password="test-password",
            role=UserRole.PROPERTY_MANAGER,
            is_active=False,
        )
        suspended_manager = User.objects.create_user(
            email="suspended-manager@example.com",
            password="test-password",
            role=UserRole.PROPERTY_MANAGER,
        )
        TeamMembership.objects.create(
            owner=self.owner,
            user=suspended_manager,
            is_active=False,
        )
        User.objects.create_user(
            email="accountant@example.com",
            password="test-password",
            role=UserRole.ACCOUNTANT,
        )

        response = self.client.get(
            reverse("properties:property-manager-options"),
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(
            response.data,
            [
                {
                    "email": manager.email,
                    "first_name": "Hodan",
                    "last_name": "Manager",
                    "full_name": "Hodan Manager",
                }
            ],
        )
        self.assertFalse(
            TeamMembership.objects.filter(owner=self.owner, user=manager).exists()
        )

    def test_only_owners_can_list_manager_options(self):
        manager = User.objects.create_user(
            email="manager@example.com",
            password="test-password",
            role=UserRole.PROPERTY_MANAGER,
        )
        self.client.force_authenticate(manager)

        response = self.client.get(
            reverse("properties:property-manager-options"),
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_only_property_owner_can_assign_manager(self):
        manager = User.objects.create_user(
            email="manager@example.com",
            password="test-password",
            role=UserRole.PROPERTY_MANAGER,
        )
        PropertyAssignment.objects.create(
            property_id=self.property.pk,
            manager=manager,
        )
        self.client.force_authenticate(manager)

        response = self.client.post(
            reverse(
                "properties:property-assign-manager",
                kwargs={"pk": self.property.pk},
            ),
            {"manager_email": manager.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_assignment_requires_active_property_manager(self):
        response = self.client.post(
            reverse(
                "properties:property-assign-manager",
                kwargs={"pk": self.property.pk},
            ),
            {"manager_email": "unknown@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(
            PropertyAssignment.objects.filter(property_id=self.property.pk).exists()
        )

    def test_unit_creation(self):
        response = self.client.post(
            reverse("properties:unit-list"),
            self.unit_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        unit = Unit.objects.get(property=self.property, unit_number="01")
        self.assertEqual(unit.rent_amount, Decimal("650.00"))

    def test_unit_numbers_increment_per_property_and_ignore_client_input(self):
        preview_response = self.client.get(
            reverse("properties:unit-next-number"),
            {"property": str(self.property.pk)},
        )
        first_response = self.client.post(
            reverse("properties:unit-list"),
            self.unit_payload(),
            format="json",
        )
        second_response = self.client.post(
            reverse("properties:unit-list"),
            self.unit_payload(),
            format="json",
        )

        self.assertEqual(preview_response.status_code, status.HTTP_200_OK)
        self.assertEqual(preview_response.data, {"unit_number": "01"})
        self.assertEqual(first_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(first_response.data["unit_number"], "01")
        self.assertEqual(second_response.data["unit_number"], "02")

        next_preview_response = self.client.get(
            reverse("properties:unit-next-number"),
            {"property": str(self.property.pk)},
        )
        self.assertEqual(next_preview_response.data, {"unit_number": "03"})

        other_property = PropertyService.create_property(
            owner=self.owner,
            name="Other Property",
            code="OTHER-01",
            address="3 Other Road",
            city="Mogadishu",
            country="Somalia",
        )
        other_response = self.client.post(
            reverse("properties:unit-list"),
            self.unit_payload(property=str(other_property.pk)),
            format="json",
        )

        self.assertEqual(other_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(other_response.data["unit_number"], "01")

    def test_unit_number_preview_requires_a_manageable_property(self):
        response = self.client.get(
            reverse("properties:unit-next-number"),
            {"property": "00000000-0000-0000-0000-000000000000"},
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_unit_cannot_be_reassigned_to_unmanaged_property(self):
        other_owner = User.objects.create_user(
            email="other-owner@example.com",
            password="test-password",
            role=UserRole.OWNER,
        )
        other_property = PropertyService.create_property(
            owner=other_owner,
            name="Other Property",
            code="OTHER-01",
            address="3 Other Road",
            city="Mogadishu",
            country="Somalia",
        )
        unit = UnitService.create_unit(
            created_by=self.owner,
            property=self.property,
            unit_number="A-101",
            floor=1,
            bedrooms=2,
            bathrooms=Decimal("1.50"),
            square_meters=Decimal("72.50"),
            rent_amount=Decimal("650.00"),
            deposit_amount=Decimal("650.00"),
        )

        response = self.client.patch(
            reverse("properties:unit-detail", kwargs={"pk": unit.pk}),
            {"property": str(other_property.pk)},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        unit.refresh_from_db()
        self.assertEqual(unit.property_id, self.property.pk)

    def test_property_archive_transitions_active_property(self):
        response = self.client.post(
            reverse("properties:property-archive", kwargs={"pk": self.property.pk}),
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.property.refresh_from_db()
        self.assertEqual(self.property.status, PropertyStatus.ARCHIVED)
        self.assertTrue(
            AuditLog.objects.filter(
                action=AuditAction.PROPERTY_ARCHIVED,
                model_name="Property",
                object_id=str(self.property.pk),
                user=self.owner,
            ).exists()
        )

    def test_property_with_units_cannot_be_archived(self):
        UnitService.create_unit(
            created_by=self.owner,
            property=self.property,
            unit_number="A-101",
            floor=1,
            bedrooms=2,
            bathrooms=Decimal("1.50"),
            square_meters=Decimal("72.50"),
            rent_amount=Decimal("650.00"),
            deposit_amount=Decimal("650.00"),
        )

        response = self.client.post(
            reverse("properties:property-archive", kwargs={"pk": self.property.pk}),
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("associated units", str(response.data["detail"]))
        self.property.refresh_from_db()
        self.assertEqual(self.property.status, PropertyStatus.ACTIVE)
        self.assertFalse(
            AuditLog.objects.filter(
                action=AuditAction.PROPERTY_ARCHIVED,
                object_id=str(self.property.pk),
            ).exists()
        )

    def test_unit_availability_returns_requested_status_counts(self):
        statuses = (
            UnitStatus.AVAILABLE,
            UnitStatus.LISTED,
            UnitStatus.OCCUPIED,
            UnitStatus.RESERVED,
            UnitStatus.MAINTENANCE,
        )
        for index, unit_status in enumerate(statuses):
            Unit.objects.create(
                property=self.property,
                unit_number=f"A-{index + 101}",
                floor=1,
                bedrooms=1,
                bathrooms=Decimal("1.00"),
                square_meters=Decimal("50.00"),
                rent_amount=Decimal("500.00"),
                deposit_amount=Decimal("0.00"),
                status=unit_status,
            )

        response = self.client.get(reverse("properties:unit-availability"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {
                "available": 1,
                "listed": 1,
                "occupied": 1,
                "reserved": 1,
                "maintenance": 1,
            },
        )
