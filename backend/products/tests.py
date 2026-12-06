from unittest.mock import patch

from django.db import OperationalError
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Stop


class TeamApiTests(TestCase):
    def test_team_endpoint_returns_migrated_team_and_members(self):
        response = APIClient().get("/api/team")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "name": "Kernel Panic",
            "members": [
                {"name": "Matěj Adamec"},
                {"name": "Ondřej Haluška"},
                {"name": "Roman Vítek"},
            ],
        })

    def test_health_endpoint_returns_ok(self):
        response = APIClient().get("/api/v1/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_health_endpoint_reports_database_loading(self):
        with patch(
            "buffet.urls.connection.cursor",
            side_effect=OperationalError("Database is unavailable"),
        ):
            response = APIClient().get("/api/v1/health")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "loading"})


class StopModelTests(TestCase):
    def test_stop_fields_are_stored_and_read_from_database(self):
        stop = Stop.objects.create(
            name="Hlavní nádraží",
            image_url="https://example.com/stop.jpg",
            is_transfer=True,
            x=12.5,
            y=34.75,
            wheelchair_accessible=True,
            has_shelter=True,
            has_bench=True,
            has_ticket_machine=True,
            has_display=True,
        )

        loaded_stop = Stop.objects.get(pk=stop.pk)

        self.assertEqual(loaded_stop.name, "Hlavní nádraží")
        self.assertEqual(loaded_stop.image_url, "https://example.com/stop.jpg")
        self.assertTrue(loaded_stop.is_transfer)
        self.assertEqual(loaded_stop.x, 12.5)
        self.assertEqual(loaded_stop.y, 34.75)
        self.assertTrue(loaded_stop.wheelchair_accessible)
        self.assertTrue(loaded_stop.has_shelter)
        self.assertTrue(loaded_stop.has_bench)
        self.assertTrue(loaded_stop.has_ticket_machine)
        self.assertTrue(loaded_stop.has_display)
