from typing import Any

from django.db import IntegrityError, transaction

from apps.accounts.models import User
from common.exceptions import ConflictErrorResponse, PermissionDeniedResponse

from ..models import Property, Unit
from ..selectors.property_selector import PropertySelector
from .validation import validate_model


class UnitService:
    @staticmethod
    def get_next_unit_number(property: Property) -> str:
        existing_numbers = Unit.objects.filter(
            property=property
        ).values_list("unit_number", flat=True)
        next_number = max(
            (
                int(number)
                for number in existing_numbers
                if number.isdecimal()
            ),
            default=0,
        ) + 1
        return f"{next_number:02d}"

    @staticmethod
    def create_unit(
        *,
        created_by: User,
        property: Property,
        **unit_data: Any,
    ) -> Unit:
        if not PropertySelector.user_can_manage_property(created_by, property):
            raise PermissionDeniedResponse(
                "You do not have permission to add units to this property."
            )

        unit_number = unit_data.pop("unit_number", None)
        try:
            with transaction.atomic():
                locked_property = Property.objects.select_for_update().get(
                    pk=property.pk
                )
                if unit_number is None:
                    unit_number = UnitService.get_next_unit_number(locked_property)

                unit = Unit(
                    property=locked_property,
                    unit_number=unit_number,
                    **unit_data,
                )
                validate_model(unit)
                unit.save()
        except IntegrityError as exc:
            raise ConflictErrorResponse(
                "A unit with this number already exists for the property."
            ) from exc
        return unit
