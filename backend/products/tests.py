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

ADMIN_API_KEY = "Kyqc49jIM+5+D0Sed8ZQ671gxkd7W/bBTWjDtZ0Zrgk="


class StopApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_headers = {
            "HTTP_AUTHORIZATION": f"Bearer {ADMIN_API_KEY}",
        }

    def test_crud_follows_swagger_contract(self):
        created = self.client.post(
            "/api/v1/stops", STOP_PAYLOAD, format="json", **self.admin_headers
        )
        self.assertEqual(created.status_code, 201)
        stop_id = created.json()["id"]
        self.assertEqual(created.json(), {"id": stop_id, **STOP_PAYLOAD, "x": None, "y": None, "has_wifi": False, "is_on_request": False})

        self.assertEqual(self.client.get(f"/api/v1/stops/{stop_id}").json()["name"], "Cejl")
        self.assertIn(stop_id, [s["id"] for s in self.client.get("/api/v1/stops").json()])

        replaced = self.client.put(
            f"/api/v1/stops/{stop_id}",
            {"name": "Nový Cejl", "wheelchair_accessible": False, "has_shelter": False, "has_ticket_machine": True},
            format="json",
            **self.admin_headers,
        )
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(replaced.json(), {
            "id": stop_id, "name": "Nový Cejl", "image_url": None,
            "wheelchair_accessible": False, "has_shelter": False, "has_ticket_machine": True,
            "x": None, "y": None, "has_wifi": False, "is_on_request": False,
        })

        deleted = self.client.delete(
            f"/api/v1/stops/{stop_id}", **self.admin_headers
        )
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(deleted.content, b"")
        self.assertEqual(self.client.get(f"/api/v1/stops/{stop_id}").status_code, 404)

    def test_unknown_fields_are_rejected(self):
        for field in ("id", "x", "has_wifi", "is_on_request"):
            with self.subTest(field=field):
                response = self.client.post(
                    "/api/v1/stops",
                    {**STOP_PAYLOAD, field: True},
                    format="json",
                    **self.admin_headers,
                )
                self.assertEqual(response.status_code, 400)
                self.assertEqual(set(response.json()), {"error"})

    def test_payload_validation_returns_swagger_error_shape(self):
        invalid_payloads = [
            {**STOP_PAYLOAD, "name": 123},
            {**STOP_PAYLOAD, "name": ""},
            {**STOP_PAYLOAD, "name": "x" * 256},
            {**STOP_PAYLOAD, "image_url": "not-a-url"},
            {**STOP_PAYLOAD, "wheelchair_accessible": "yes"},
            {**STOP_PAYLOAD, "image_url": "https://example.com/" + "x" * 250},
        ]
        for payload in invalid_payloads:
            with self.subTest(payload=payload):
                response = self.client.post(
                    "/api/v1/stops",
                    payload,
                    format="json",
                    **self.admin_headers,
                )
                self.assertEqual(response.status_code, 400)
                self.assertEqual(set(response.json()), {"error"})

    def test_invalid_and_missing_stop_ids_return_swagger_errors(self):
        for stop_id in ("0", "-1", "abc", "1.5"):
            for method in ("get", "put", "delete"):
                with self.subTest(stop_id=stop_id, method=method):
                    request = getattr(self.client, method)
                    url = f"/api/v1/stops/{stop_id}"
                    response = (
                        request(
                            url,
                            STOP_PAYLOAD,
                            format="json",
                            **self.admin_headers,
                        )
                        if method == "put"
                        else request(url, **self.admin_headers)
                    )
                    self.assertEqual(response.status_code, 400)
                    self.assertEqual(set(response.json()), {"error"})

        missing_id = "/api/v1/stops/999999999"
        for method in ("get", "put", "delete"):
            with self.subTest(method=method):
                request = getattr(self.client, method)
                response = (
                    request(
                        missing_id,
                        STOP_PAYLOAD,
                        format="json",
                        **self.admin_headers,
                    )
                    if method == "put"
                    else request(missing_id, **self.admin_headers)
                )
                self.assertEqual(response.status_code, 404)
                self.assertEqual(set(response.json()), {"error"})

    def test_create_requires_fields(self):
        response = self.client.post(
            "/api/v1/stops",
            {"name": "Bez vybavení"},
            format="json",
            **self.admin_headers,
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(set(response.json()), {"error"})

    def test_mutations_require_valid_admin_bearer_key(self):
        stop = Stop.objects.create(
            name="Původní zastávka",
            wheelchair_accessible=True,
            has_shelter=False,
            has_ticket_machine=True,
        )
        original_count = Stop.objects.count()

        for headers in ({}, {"HTTP_AUTHORIZATION": "Bearer invalid-key"}):
            for method in ("post", "put", "delete"):
                with self.subTest(headers=headers, method=method):
                    request = getattr(self.client, method)
                    url = (
                        f"/api/v1/stops/{stop.pk}"
                        if method != "post"
                        else "/api/v1/stops"
                    )
                    response = (
                        request(
                            url,
                            STOP_PAYLOAD,
                            format="json",
                            **headers,
                        )
                        if method in ("post", "put")
                        else request(url, **headers)
                    )
                    self.assertEqual(response.status_code, 401)
                    self.assertEqual(set(response.json()), {"error"})

        stop.refresh_from_db()
        self.assertEqual(Stop.objects.count(), original_count)
        self.assertEqual(stop.name, "Původní zastávka")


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
