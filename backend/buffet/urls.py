"""
URL configuration for buffet project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.db import OperationalError, connection
from django.http import JsonResponse
from django.urls import include, path

from products.connections import connections
from products.network_admin import AdminLines, AdminStops
from products.products_api import TeamView
from products.timetable import active, timetable
from products.views import LineViewSet, NetworkView, StopViewSet

stop_list = StopViewSet.as_view({"get": "list", "post": "create"})
stop_detail = StopViewSet.as_view({"get": "retrieve", "put": "update", "delete": "destroy"})
stop_lines = StopViewSet.as_view({"get": "lines"})
line_list = LineViewSet.as_view({"get": "list", "post": "create"})
line_detail = LineViewSet.as_view({"get": "retrieve", "put": "update", "delete": "destroy"})


def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except OperationalError:
        return JsonResponse({"status": "loading"}, status=503)
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("api/v1/connections", connections),
    path("api/v1/lines/<str:pk>/trips", timetable, {"kind": "lines"}),
    path("api/v1/stops/<str:pk>/departures", timetable, {"kind": "stops"}),
    path("api/v1/trips/<str:pk>", timetable, {"kind": "trips"}),
    path("api/v1/vehicles/active", active),
    path("api/product", include("products.urls")),
    path("api/team", TeamView.as_view(), name="team"),
    path("api/v1/health", health),
    path("api/v1/network", NetworkView.as_view()),
    path("api/v1/stops", stop_list),
    path("api/v1/stops/<str:pk>", stop_detail),
    path("api/v1/stops/<str:pk>/lines", stop_lines),
    path("api/v1/lines", line_list),
    path("api/v1/lines/<str:pk>", line_detail),
]

for resource, view in (("lines", AdminLines), ("stops", AdminStops)):
    prefix = f"api/v1/admin/{resource}"
    urlpatterns += [
        path(prefix, view.as_view({"get": "list", "post": "create"})),
        path(
            prefix + "/<str:pk>",
            view.as_view(
                {
                    "get": "retrieve",
                    "patch": "partial_update",
                    "delete": "destroy",
                }
            ),
        ),
    ]
