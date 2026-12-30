import math

from django.db import IntegrityError, transaction
from django.db.models import Prefetch
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Line, Route, RouteStop, Stop
from .network import refresh_transfers, replace_placements, replace_routes
from .permissions import AdminPermission
from .serializers import LineSerializer, StopSerializer
from .views import LineViewSet, StopViewSet


class StrictInput:
    def to_internal_value(self, data):
        if not isinstance(data, dict) or set(data) - set(self.fields) or "id" in data:
            raise ValidationError("Expected an object with writable fields only.")
        return super().to_internal_value(data)


class PositiveId(serializers.IntegerField):
    def __init__(self, **kwargs):
        super().__init__(min_value=1, max_value=2**63 - 1, **kwargs)

    def to_internal_value(self, data):
        if type(data) is not int:
            raise ValidationError("Expected a positive integer.")
        return super().to_internal_value(data)


class Placement(StrictInput, serializers.Serializer):
    line_id = PositiveId()
    direction = serializers.ChoiceField(choices=Route.DIRECTION_CHOICES)
    position = PositiveId()

    def validate(self, attrs):
        if set(attrs) != set(self.fields):
            raise ValidationError("Each placement needs line_id, direction and position.")
        return attrs


class NetworkSerializer(StrictInput):
    @transaction.atomic
    def save(self, **kwargs):
        changes = self.validated_data.pop(self.relation, None)
        try:
            obj = super().save(**kwargs)
            if changes is not None:
                self.apply_changes(obj, changes)
                refresh_transfers()
            obj.refresh_from_db()
            return obj
        except IntegrityError as exc:
            raise ValidationError("Network update conflicts with existing data.") from exc


class Coordinate(serializers.FloatField):
    def to_internal_value(self, value):
        if type(value) not in (int, float) or not math.isfinite(float(value)):
            raise ValidationError("Expected a finite coordinate.")
        return super().to_internal_value(value)


class AdminStopSerializer(NetworkSerializer, serializers.ModelSerializer):
    relation = "placements"
    apply_changes = staticmethod(replace_placements)
    placements = Placement(many=True, required=False, write_only=True)
    name = StopSerializer.StrictCharField(max_length=255)
    # Campus map bounds: 0 <= coordinate * 0.25 + axis offset <= 64.
    x = Coordinate(required=False, allow_null=True, min_value=-80.48, max_value=175.52)
    y = Coordinate(required=False, allow_null=True, min_value=-71.88, max_value=184.12)

    class Meta:
        model = Stop
        fields = [
            "id",
            "name",
            "image_url",
            "x",
            "y",
            "wheelchair_accessible",
            "has_shelter",
            "has_bench",
            "has_ticket_machine",
            "has_display",
            "has_wifi",
            "is_on_request",
            "placements",
        ]

    def validate_image_url(self, value):
        if value and not value.startswith("/images/"):
            return serializers.URLField().run_validation(value)
        return value

    def validate(self, attrs):
        x = attrs.get("x", getattr(self.instance, "x", None))
        y = attrs.get("y", getattr(self.instance, "y", None))
        if (x is None) != (y is None):
            raise ValidationError("Set both coordinates or neither.")
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["placements"] = [
            {
                "line_id": row.route.line_id,
                "direction": row.route.direction,
                "position": row.position,
            }
            for row in instance.route_stops.all()
        ]
        data["is_transfer"] = len({p["line_id"] for p in data["placements"]}) > 1
        return data


class AdminLineSerializer(NetworkSerializer, LineSerializer):
    relation = "routes"
    apply_changes = staticmethod(replace_routes)
    routes = serializers.JSONField(write_only=True, required=False)

    class Meta(LineSerializer.Meta):
        fields = LineSerializer.Meta.fields + ["routes"]

    def validate_routes(self, value):
        if not isinstance(value, dict) or set(value) - {"outbound", "inbound"}:
            raise ValidationError("Expected outbound and/or inbound.")
        result = {}
        for key in ("outbound", "inbound"):
            if key not in value:
                continue
            stops = value[key]
            if key == "inbound" and stops is None:
                continue
            if key == "inbound" and stops == "reverse" and "outbound" in result:
                stops = result["outbound"][::-1]
            if not isinstance(stops, list):
                raise ValidationError("Expected a list of stop IDs.")
            result[key] = [PositiveId().run_validation(pk) for pk in stops]
        if "outbound" in result and "inbound" not in value:
            result["inbound"] = result["outbound"][::-1]
        return result

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["routes"] = {
            route.direction: [row.stop_id for row in route.route_stops.all()]
            for route in instance.routes.all()
        }
        if "outbound" in data["routes"]:
            data["routes"].setdefault("inbound", None)
        return data


class AdminNetwork:
    permission_classes = [AdminPermission]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_serializer_class(self):
        return self.serializer_class

    def get_queryset(self):
        if self.action == "partial_update":
            return self.queryset.select_for_update()
        return self.queryset.all()

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        obj = self.get_object()
        serializer = self.get_serializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AdminStops(AdminNetwork, StopViewSet):
    serializer_class = AdminStopSerializer
    queryset = Stop.objects.order_by("id").prefetch_related(
        Prefetch("route_stops", queryset=RouteStop.objects.select_related("route"))
    )


class AdminLines(AdminNetwork, LineViewSet):
    serializer_class = AdminLineSerializer
    queryset = Line.objects.order_by("id").prefetch_related("routes__route_stops")
