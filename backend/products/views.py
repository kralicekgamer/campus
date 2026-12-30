from django.db.models import Prefetch
from django.http import Http404
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import (
    NotFound,
    ValidationError,
)
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Line, Route, RouteStop, Stop
from .network import delete_line, delete_stop
from .permissions import NetworkPermission
from .serializers import (
    LineDetailSerializer,
    LineSerializer,
    StopSerializer,
)


class NetworkView(APIView):
    def get(self, request):
        stops = Stop.objects.order_by("id")
        lines = Line.objects.order_by("id").prefetch_related(
            Prefetch("routes__route_stops", queryset=RouteStop.objects.select_related("stop"))
        )
        return Response(
            {
                "stops": [
                    {
                        **StopSerializer(s).data,
                        "has_bench": s.has_bench,
                        "has_display": s.has_display,
                    }
                    for s in stops
                ],
                "lines": LineDetailSerializer(lines, many=True).data,
            }
        )


class NetworkViewSet(viewsets.ModelViewSet):
    permission_classes = [NetworkPermission]
    max_id = str(2**63 - 1)

    def get_authenticate_header(self, request):
        return "Bearer"

    def initial(self, request, *args, **kwargs):
        # Oprávnění musí mít přednost i u neplatné adresy administrace.
        super().initial(request, *args, **kwargs)
        pk = kwargs.get("pk")
        if pk is None:
            return
        digits = pk.lstrip("0")
        if not digits or not digits.isascii() or not digits.isdecimal():
            raise ValidationError(self.invalid_id)
        if (len(digits), digits) > (len(self.max_id), self.max_id):
            raise NotFound(self.missing_id)
        self.kwargs["pk"] = digits


class StopViewSet(NetworkViewSet):
    def perform_destroy(self, instance):
        delete_stop(instance)

    queryset = Stop.objects.order_by("id")
    serializer_class = StopSerializer
    invalid_id = "Invalid stop ID."
    missing_id = "Stop not found."

    @action(detail=True, methods=["get"])
    def lines(self, request, pk=None):
        """GET /api/v1/stops/{id}/lines: our proposed contract, Lines.yaml does not define it."""
        stop = self.get_object()
        lines = Line.objects.filter(routes__route_stops__stop=stop).distinct().order_by("id")
        return Response(LineSerializer(lines, many=True).data)

    def handle_exception(self, exc):
        response = super().handle_exception(exc)
        if response.status_code >= 400:
            detail = (
                response.data.get("detail", response.data)
                if isinstance(response.data, dict)
                else response.data
            )
            response.data = {"error": str(detail)}
        return response


class LineViewSet(NetworkViewSet):
    """/api/v1/lines from Lines.yaml: reads are public, writes need the admin bearer key."""

    def perform_destroy(self, instance):
        delete_line(instance)

    queryset = Line.objects.order_by("id")
    serializer_class = LineSerializer
    invalid_id = "Invalid line ID."
    missing_id = "Line not found"
    http_method_names = ["get", "post", "put", "delete", "head", "options"]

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
                        Prefetch(
                            "route_stops",
                            queryset=RouteStop.objects.select_related("stop").order_by("position"),
                        )
                    ),
                )
            )
        return super().get_queryset()

    def get_serializer_class(self):
        return LineDetailSerializer if self.action == "retrieve" else LineSerializer

    def get_object(self):
        try:
            return super().get_object()
        except Http404:
            raise NotFound(self.missing_id)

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
