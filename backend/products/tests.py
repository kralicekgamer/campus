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


STOP_PAYLOAD = {
    "name": "Cejl",
    "image_url": "https://example.com/stops/cejl.jpg",
    "wheelchair_accessible": True,
    "has_shelter": True,
    "has_ticket_machine": False,
}


class StopApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_crud_follows_swagger_contract(self):
        created = self.client.post("/api/v1/stops", STOP_PAYLOAD, format="json")
        self.assertEqual(created.status_code, 201)
        stop_id = created.json()["id"]
        self.assertEqual(created.json(), {"id": stop_id, **STOP_PAYLOAD, "x": None, "y": None, "has_wifi": False, "is_on_request": False})

        self.assertEqual(self.client.get(f"/api/v1/stops/{stop_id}").json()["name"], "Cejl")
        self.assertIn(stop_id, [s["id"] for s in self.client.get("/api/v1/stops").json()])

        replaced = self.client.put(
            f"/api/v1/stops/{stop_id}",
            {"name": "Nový Cejl", "wheelchair_accessible": False, "has_shelter": False, "has_ticket_machine": True},
            format="json",
        )
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(replaced.json(), {
            "id": stop_id, "name": "Nový Cejl", "image_url": None,
            "wheelchair_accessible": False, "has_shelter": False, "has_ticket_machine": True,
            "x": None, "y": None, "has_wifi": False, "is_on_request": False,
        })

        deleted = self.client.delete(f"/api/v1/stops/{stop_id}")
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(deleted.content, b"")
        self.assertEqual(self.client.get(f"/api/v1/stops/{stop_id}").status_code, 404)

    def test_wifi_and_on_request_are_optional_extras(self):
        response = self.client.post(
            "/api/v1/stops", {**STOP_PAYLOAD, "has_wifi": True, "is_on_request": True}, format="json"
        )
        self.assertEqual(response.status_code, 201)
        stop = Stop.objects.get(pk=response.json()["id"])
        self.assertTrue(stop.has_wifi)
        self.assertTrue(stop.is_on_request)

    def test_create_requires_fields(self):
        response = self.client.post("/api/v1/stops", {"name": "Bez vybavení"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            set(response.json()),
            {"wheelchair_accessible", "has_shelter", "has_ticket_machine"},
        )


class SeedStopsTests(TestCase):
    def test_seed_loads_csv_with_existing_images(self):
        from pathlib import Path

        from django.core.management import call_command

        call_command("seed_stops")
        call_command("seed_stops")  # idempotent

        self.assertEqual(Stop.objects.count(), 15)
        stop = Stop.objects.get(pk=2)
        self.assertEqual(stop.name, "Ada Exchange")
        self.assertTrue(stop.is_transfer)
        self.assertEqual((stop.x, stop.y), (39.37, 24.84))
        self.assertTrue(stop.has_ticket_machine)
        self.assertEqual(stop.image_url, "/images/stops/adaExchange.jpg")
        self.assertTrue(stop.has_wifi)
        self.assertFalse(stop.is_on_request)
        self.assertEqual(APIClient().get("/api/v1/stops/2").json()["x"], 39.37)
        self.assertEqual(
            list(Stop.objects.filter(is_on_request=True).order_by("id").values_list("id", flat=True)),
            [5, 10, 12, 13],
        )

        public = Path(__file__).resolve().parents[2] / "frontend" / "public"
        if public.exists():  # frontend isn't in the backend Docker image
            for s in Stop.objects.all():
                self.assertTrue((public / s.image_url.lstrip("/")).exists(), s.image_url)
