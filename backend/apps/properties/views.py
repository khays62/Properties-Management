from uuid import UUID

from django.db.models import Count, QuerySet
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.services.property_assignment_service import (
    PropertyAssignmentService,
)
from apps.accounts.selectors.user_selector import UserSelector
from apps.audit.services.audit_log_service import AuditContext

from .models import Property, Unit, UnitImage
from .permissions import (
    CanAssignPropertyManager,
    CanManageProperty,
    CanManageUnit,
)
from .selectors.property_selector import PropertySelector
from .selectors.unit_selector import UnitSelector
from .serializers import (
    PropertyDetailSerializer,
    AssignPropertyManagerSerializer,
    PropertyAssignmentSerializer,
    PropertyManagerOptionSerializer,
    PropertySerializer,
    UnitDetailSerializer,
    UnitImageSerializer,
    UnitSerializer,
)
from .services.property_service import PropertyService
from .services.unit_service import UnitService


class PropertyViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = (CanManageProperty,)

    def get_queryset(self) -> QuerySet[Property]:
        queryset = PropertySelector.get_properties(
            user=self.request.user,
            status=self.request.query_params.get("status"),
            city=self.request.query_params.get("city"),
            search=self.request.query_params.get("search"),
        )
        queryset = queryset.annotate(unit_count=Count("units")).order_by(
            "name",
            "id",
        )
        if self.action == "retrieve":
            queryset = queryset.prefetch_related("units")
        return queryset

    def get_serializer_class(self) -> type[serializers.BaseSerializer]:
        if self.action == "retrieve":
            return PropertyDetailSerializer
        return PropertySerializer

    def perform_create(self, serializer: serializers.BaseSerializer) -> None:
        serializer.instance = PropertyService.create_property(
            owner=self.request.user,
            **serializer.validated_data,
        )

    @action(
        detail=False,
        methods=["get"],
        url_path="manager-options",
        permission_classes=(CanAssignPropertyManager,),
    )
    def manager_options(self, request: Request) -> Response:
        managers = UserSelector.get_active_property_managers(owner=request.user)
        return Response(PropertyManagerOptionSerializer(managers, many=True).data)

    @action(detail=True, methods=["post"], url_path="archive")
    def archive(self, request: Request, pk: str | None = None) -> Response:
        property_obj = self.get_object()
        archived_property = PropertyService.archive_property(
            property_obj,
            archived_by=request.user,
            audit_context=AuditContext.from_request(request),
        )
        return Response(self.get_serializer(archived_property).data)

    @action(
        detail=True,
        methods=["post"],
        url_path="assign-manager",
        permission_classes=(CanAssignPropertyManager,),
    )
    def assign_manager(self, request: Request, pk: str | None = None) -> Response:
        property_obj = self.get_object()
        input_serializer = AssignPropertyManagerSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)
        assignment = PropertyAssignmentService.assign_manager(
            property_obj=property_obj,
            manager_email=input_serializer.validated_data["manager_email"],
            assigned_by=request.user,
        )
        return Response(PropertyAssignmentSerializer(assignment).data)


class UnitViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = (CanManageUnit,)

    def get_queryset(self) -> QuerySet[Unit]:
        queryset = UnitSelector.get_units(
            user=self.request.user,
            property_id=self.request.query_params.get("property"),
            status=self.request.query_params.get("status"),
            search=self.request.query_params.get("search"),
        )
        if self.action == "retrieve":
            queryset = queryset.prefetch_related("images")
        return queryset

    def get_serializer_class(self) -> type[serializers.BaseSerializer]:
        if self.action == "retrieve":
            return UnitDetailSerializer
        return UnitSerializer

    def perform_create(self, serializer: serializers.BaseSerializer) -> None:
        serializer.instance = UnitService.create_unit(
            created_by=self.request.user,
            **serializer.validated_data,
        )

    def perform_update(self, serializer: serializers.BaseSerializer) -> None:
        property_obj = serializer.validated_data.get(
            "property",
            serializer.instance.property,
        )
        self.check_object_permissions(self.request, property_obj)
        serializer.save()

    @action(detail=False, methods=["get"], url_path="next-number")
    def next_number(self, request: Request) -> Response:
        property_id = request.query_params.get("property")
        if not property_id:
            raise ValidationError({"property": "Select a property."})
        try:
            property_uuid = UUID(property_id)
        except ValueError as exc:
            raise NotFound("Property not found.") from exc

        property_obj = PropertySelector.get_queryset(request.user).filter(
            pk=property_uuid
        ).first()
        if property_obj is None:
            raise NotFound("Property not found.")

        return Response(
            {"unit_number": UnitService.get_next_unit_number(property_obj)}
        )

    @action(detail=False, methods=["get"], url_path="availability")
    def availability(self, request: Request) -> Response:
        return Response(UnitSelector.get_availability(user=request.user))


class UnitImageViewSet(viewsets.ModelViewSet):
    serializer_class = UnitImageSerializer
    permission_classes = (CanManageUnit,)
    queryset = UnitImage.objects.all()

    def get_queryset(self) -> QuerySet[UnitImage]:
        return UnitSelector.get_image_queryset(
            user=self.request.user,
            unit_id=self.request.query_params.get("unit"),
        )

    def perform_create(self, serializer: serializers.BaseSerializer) -> None:
        self.check_object_permissions(self.request, serializer.validated_data["unit"])
        serializer.save()

    def perform_update(self, serializer: serializers.BaseSerializer) -> None:
        unit = serializer.validated_data.get("unit", serializer.instance.unit)
        self.check_object_permissions(self.request, unit)
        serializer.save()
