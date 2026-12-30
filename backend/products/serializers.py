import re

from rest_framework import serializers

from .models import Line, Product, Route, RouteStop, Stop, Team, TeamMember


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ["id", "name", "cost"]
        read_only_fields = ["id"]


class TeamMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeamMember
        fields = ["name"]


class TeamSerializer(serializers.ModelSerializer):
    members = TeamMemberSerializer(many=True, read_only=True)

    class Meta:
        model = Team
        fields = ["name", "members"]


class StopSerializer(serializers.ModelSerializer):
    image_url = serializers.URLField(max_length=255, allow_null=True, required=False, default=None)

    class StrictCharField(serializers.CharField):
        def to_internal_value(self, data):
            if not isinstance(data, str):
                self.fail("invalid")
            return super().to_internal_value(data)

    class StrictBooleanField(serializers.BooleanField):
        def to_internal_value(self, data):
            if not isinstance(data, bool):
                self.fail("invalid", input=data)
            return data

    name = StrictCharField(required=True, allow_blank=False, max_length=255)
    wheelchair_accessible = StrictBooleanField(required=True)
    has_shelter = StrictBooleanField(required=True)
    has_ticket_machine = StrictBooleanField(required=True)

    class Meta:
        model = Stop
        fields = [
            "id",
            "name",
            "image_url",
            "wheelchair_accessible",
            "has_shelter",
            "has_ticket_machine",
            "x",
            "y",
            "has_wifi",
            "is_on_request",
        ]
        read_only_fields = ["id", "x", "y", "has_wifi", "is_on_request"]
        extra_kwargs = {
            "image_url": {"default": None},
        }

    def to_internal_value(self, data):
        allowed_fields = {
            "name",
            "image_url",
            "wheelchair_accessible",
            "has_shelter",
            "has_ticket_machine",
        }
        if hasattr(data, "keys"):
            unknown_fields = set(data.keys()) - allowed_fields
            if unknown_fields:
                raise serializers.ValidationError(
                    {"non_field_errors": (f"Unknown field(s): {', '.join(sorted(unknown_fields))}")}
                )
        return super().to_internal_value(data)


class StrictCharField(serializers.CharField):
    """Accepts only JSON strings (no numbers or booleans turned into text)."""

    def to_internal_value(self, data):
        if not isinstance(data, str):
            self.fail("invalid")
        return super().to_internal_value(data)


class LineSerializer(serializers.ModelSerializer):
    # LineInput in Lines.yaml: all four fields required, color as #RRGGBB.
    number = StrictCharField(max_length=20, trim_whitespace=False)
    name = StrictCharField(max_length=255, trim_whitespace=False)
    type = StrictCharField(max_length=50, trim_whitespace=False)
    color = StrictCharField(trim_whitespace=False)

    class Meta:
        model = Line
        fields = ["id", "number", "name", "type", "color"]
        read_only_fields = ["id"]

    def validate_color(self, value):
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", value):
            raise serializers.ValidationError("Color must match ^#[0-9A-Fa-f]{6}$.")
        return value

    def validate_number(self, value):
        lines = Line.objects.filter(number=value)
        if self.instance is not None:
            lines = lines.exclude(pk=self.instance.pk)
        if lines.exists():
            raise serializers.ValidationError("A line with this number already exists.")
        return value


class RouteStopSerializer(serializers.ModelSerializer):
    # Our proposed contract (Lines.yaml has no stops in Route): stop id, name, position.
    id = serializers.IntegerField(source="stop.id")
    name = serializers.CharField(source="stop.name")

    class Meta:
        model = RouteStop
        fields = ["id", "name", "position"]


class RouteSerializer(serializers.ModelSerializer):
    # Swagger: "direction" is a string like "Notebook Quay", so we return the name of
    # the route's last stop; the database keeps outbound/inbound.
    direction = serializers.SerializerMethodField()
    stops = RouteStopSerializer(source="route_stops", many=True, read_only=True)

    class Meta:
        model = Route
        fields = ["id", "direction", "stops"]

    def get_direction(self, route):
        route_stops = list(route.route_stops.all())
        return route_stops[-1].stop.name if route_stops else route.direction


class LineDetailSerializer(LineSerializer):
    routes = RouteSerializer(many=True, read_only=True)

    class Meta(LineSerializer.Meta):
        fields = LineSerializer.Meta.fields + ["routes"]
