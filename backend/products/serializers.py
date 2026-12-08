from rest_framework import serializers
from .models import Product, Stop, Team, TeamMember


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
    image_url = serializers.URLField(
        max_length=255, allow_null=True, required=False, default=None
    )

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
            "id", "name", "image_url", "wheelchair_accessible", "has_shelter",
            "has_ticket_machine", "x", "y", "has_wifi", "is_on_request",
        ]
        read_only_fields = ["id", "x", "y", "has_wifi", "is_on_request"]
        extra_kwargs = {
            "image_url": {"default": None},
        }

    def to_internal_value(self, data):
        allowed_fields = {
            "name", "image_url", "wheelchair_accessible", "has_shelter",
            "has_ticket_machine",
        }
        if hasattr(data, "keys"):
            unknown_fields = set(data.keys()) - allowed_fields
            if unknown_fields:
                raise serializers.ValidationError(
                    {
                        "non_field_errors": (
                            f"Unknown field(s): {', '.join(sorted(unknown_fields))}"
                        )
                    }
                )
        return super().to_internal_value(data)
