import hashlib
import hmac
import os

from django.db.models import Prefetch
from django.http import Http404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import (
    AuthenticationFailed,
    NotFound,
    ValidationError,
)
from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Line, Product, Route, RouteStop, Stop, Team
from .network import delete_line, delete_stop
from .serializers import (
    LineDetailSerializer,
    LineSerializer,
    ProductSerializer,
    StopSerializer,
    TeamSerializer,
)


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer

    def list(self, request, *args, **kwargs):
        products = Product.objects.all()
        serializer = self.get_serializer(products, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data, status=status.HTTP_200_OK)

    def update(self, request, *args, **kwargs):
        try:
            product = self.get_object()
        except Http404:
            return Response(
                {"message": "Product does not exist"},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = self.get_serializer(product, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data, status=status.HTTP_200_OK)

    def destroy(self, request, *args, **kwargs):
        try:
            product = self.get_object()
            product.delete()

            return Response(
                {"message": "Product was deleted permanently from DB."},
                status=status.HTTP_200_OK,
            )
        except Http404:
            return Response(
                {"message": "Product was deleted permanently from DB."},
                status=status.HTTP_200_OK,
            )


class TeamView(APIView):
    def get(self, request):
        team = Team.objects.prefetch_related("members").first()
        if team is None:
            return Response(
                {"message": "Team has not been configured."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(TeamSerializer(team).data, status=status.HTTP_200_OK)


# Keep the deployed competition key working until the environment overrides it.
def valid_key(key, *, require_configured=False):
    configured = os.getenv("ADMIN_API_KEY")
    if configured is not None:
        return bool(configured) and hmac.compare_digest(key.encode(), configured.encode())
    if require_configured:
        return False
    return hmac.compare_digest(hashlib.sha256(key.encode()).hexdigest(), "2555aa62f10136b61d401e01a50c77aa55aa1790d7190fb24c5062c140c42833")


class NetworkView(APIView):
    def get(self, request):
        stops = Stop.objects.order_by("id")
        lines = Line.objects.order_by("id").prefetch_related(
            Prefetch("routes__route_stops", queryset=RouteStop.objects.select_related("stop"))
        )
        return Response({
            "stops": [
                {**StopSerializer(s).data, "has_bench": s.has_bench, "has_display": s.has_display}
                for s in stops
            ],
            "lines": LineDetailSerializer(lines, many=True).data,
        })


class StopAdminKeyPermission(BasePermission):
    require_key = False

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS and not self.require_key:
            return True

        scheme, separator, key = request.headers.get(
            "Authorization", ""
        ).partition(" ")
        if (
            not separator
            or scheme.lower() != "bearer"
            or not valid_key(key, require_configured=self.require_key)
        ):
            raise AuthenticationFailed("Invalid or missing admin API key.")
        return True


class StopViewSet(viewsets.ModelViewSet):
    def perform_destroy(self, instance):
        delete_stop(instance)

    queryset = Stop.objects.order_by("id")
    serializer_class = StopSerializer
    permission_classes = [StopAdminKeyPermission]

    def get_authenticate_header(self, request):
        return "Bearer"

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        pk = kwargs.get("pk")
        if pk is not None:
            if not pk.isascii() or not pk.isdecimal():
                raise ValidationError("Invalid stop ID.")
            significant_digits = pk.lstrip("0")
            if not significant_digits:
                raise ValidationError("Invalid stop ID.")
            max_id = "9223372036854775807"
            if len(significant_digits) > len(max_id) or (
                len(significant_digits) == len(max_id)
                and significant_digits > max_id
            ):
                raise NotFound("Stop not found.")

    @action(detail=True, methods=["get"])
    def lines(self, request, pk=None):
        """GET /api/v1/stops/{id}/lines: our proposed contract, Lines.yaml does not define it."""
        stop = self.get_object()
        lines = Line.objects.filter(routes__route_stops__stop=stop).distinct().order_by("id")
        return Response(LineSerializer(lines, many=True).data)

    def handle_exception(self, exc):
        response = super().handle_exception(exc)
        if response.status_code >= 400:
            detail = response.data.get("detail", response.data) if isinstance(response.data, dict) else response.data
            response.data = {"error": str(detail)}
        return response


class LineViewSet(viewsets.ModelViewSet):
    """/api/v1/lines from Lines.yaml: reads are public, writes need the admin bearer key."""

    def perform_destroy(self, instance):
        delete_line(instance)

    queryset = Line.objects.order_by("id")
    serializer_class = LineSerializer
    permission_classes = [StopAdminKeyPermission]
    http_method_names = ["get", "post", "put", "delete", "head", "options"]

    def get_authenticate_header(self, request):
        return "Bearer"

    def update(self, request, *args, **kwargs):
        # PUT replaces the whole line (Lines.yaml); partial updates are not offered.
        kwargs["partial"] = False
        return super().update(request, *args, **kwargs)

    def get_queryset(self):
        if self.action == "retrieve":
            return Line.objects.prefetch_related(
                Prefetch(
                    "routes",
                    queryset=Route.objects.order_by("-direction").prefetch_related(
                        Prefetch("route_stops", queryset=RouteStop.objects.select_related("stop").order_by("position"))
                    ),
                )
            )
        return super().get_queryset()

    def get_serializer_class(self):
        return LineDetailSerializer if self.action == "retrieve" else LineSerializer

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        pk = kwargs.get("pk")
        if pk is not None and (not pk.isascii() or not pk.isdecimal() or int(pk) < 1):
            raise ValidationError("Invalid line ID.")
        if pk is not None and int(pk) > 9223372036854775807:
            raise NotFound("Line not found")

    def get_object(self):
        try:
            return super().get_object()
        except Http404:
            raise NotFound("Line not found")

    def handle_exception(self, exc):
        # Lines.yaml error shape: {"error": "<message>"}
        response = super().handle_exception(exc)
        if response.status_code == 401:
            response.data = {"error": "Unauthorized"}
        elif response.status_code >= 400:
            response.data = {"error": error_message(response.data)}
        return response


def error_message(data):
    """Flattens DRF error details ({"color": ["..."]}) into one readable line."""
    if isinstance(data, dict):
        if set(data) == {"detail"}:
            return str(data["detail"])
        parts = []
        for field, errors in data.items():
            errors = errors if isinstance(errors, list) else [errors]
            text = " ".join(str(e) for e in errors)
            parts.append(text if field == "non_field_errors" else f"{field}: {text}")
        return "Invalid request data: " + "; ".join(parts)
    if isinstance(data, list):
        return " ".join(str(e) for e in data)
    return str(data)
