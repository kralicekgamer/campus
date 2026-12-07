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
    class Meta:
        model = Stop
        fields = ["id", "name", "image_url", "wheelchair_accessible", "has_shelter", "has_ticket_machine",
                  # optional extras beyond the Swagger contract: map position (nullable) and our own flags (default False)
                  "x", "y", "has_wifi", "is_on_request"]
        read_only_fields = ["id"]
        extra_kwargs = {
            # PUT replaces the whole stop, so a missing image_url becomes null
            "image_url": {"default": None},
            "wheelchair_accessible": {"required": True},
            "has_shelter": {"required": True},
            "has_ticket_machine": {"required": True},
        }
