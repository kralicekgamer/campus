import os
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Line, NetworkState, Route, Stop


@patch.dict(os.environ, {"ADMIN_API_KEY": "test-key"})
class NetworkContractTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.first = Stop.objects.create(name="First", x=1, y=2, has_bench=True)
        cls.middle = Stop.objects.create(name="Middle", x=3, y=4, has_display=True)
        cls.last = Stop.objects.create(name="Last")

    def setUp(self):
        self.admin = APIClient()
        self.admin.credentials(HTTP_AUTHORIZATION="Bearer test-key")
        self.public = APIClient()

    def create_line(self, number, routes):
        response = self.admin.post(
            "/api/v1/admin/lines",
            {
                "number": number,
                "name": f"Line {number}",
                "type": "bus",
                "color": "#123456",
                "routes": routes,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()["id"]

    def snapshot(self):
        response = self.public.get("/api/v1/network")
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def test_network_ids_and_authentication(self):
        for resource, missing in (("lines", "Line not found"), ("stops", "Stop not found.")):
            for prefix, client in (("", self.public), ("admin/", self.admin)):
                url = f"/api/v1/{prefix}{resource}/"
                for invalid in ("0", "00", "-1", "abc", "1a"):
                    with self.subTest(url=url, invalid=invalid):
                        response = client.get(url + invalid)
                        self.assertEqual(response.status_code, 400)
                        self.assertIn(f"Invalid {resource[:-1]} ID.", response.json()["error"])
                response = client.get(url + str(2**63))
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json(), {"error": missing})
            denied = self.public.get(f"/api/v1/admin/{resource}/abc")
            self.assertEqual(denied.status_code, 401)
            self.assertEqual(denied["WWW-Authenticate"], "Bearer")
        response = self.public.get(f"/api/v1/stops/00{self.first.pk}")
        self.assertEqual(response.json()["id"], self.first.pk)

    def test_public_snapshot_keeps_loop_order_and_exposes_extended_features(self):
        stop_ids = [self.first.pk, self.middle.pk, self.first.pk, self.last.pk]
        line = self.create_line("T", {"outbound": stop_ids, "inbound": None})

        snapshot = self.snapshot()
        self.assertEqual(set(snapshot), {"stops", "lines"})
        by_id = {stop["id"]: stop for stop in snapshot["stops"]}
        self.assertIs(by_id[self.first.pk]["has_bench"], True)
        self.assertIs(by_id[self.middle.pk]["has_display"], True)
        self.assertIsNone(by_id[self.last.pk]["x"])
        self.assertIsNone(by_id[self.last.pk]["y"])
        self.assertEqual(len(snapshot["lines"]), 1)

        detail = self.public.get(f"/api/v1/lines/{line}")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(snapshot["lines"], [detail.json()])
        (route,) = detail.json()["routes"]
        self.assertEqual(route["direction"], self.last.name)
        self.assertEqual([stop["id"] for stop in route["stops"]], stop_ids)
        self.assertEqual([stop["position"] for stop in route["stops"]], [1, 2, 3, 4])
        serving = self.public.get(f"/api/v1/stops/{self.first.pk}/lines")
        self.assertEqual(serving.status_code, 200)
        self.assertEqual([item["id"] for item in serving.json()], [line])

    def test_patch_distinguishes_omitted_and_empty_relations(self):
        line = self.create_line("T", {"outbound": [self.first.pk, self.middle.pk]})
        stop_url = f"/api/v1/admin/stops/{self.middle.pk}"
        line_url = f"/api/v1/admin/lines/{line}"

        stop_response = self.admin.patch(stop_url, {"name": "Renamed"}, format="json")
        self.assertEqual(stop_response.status_code, 200, stop_response.content)
        self.assertCountEqual(
            stop_response.json()["placements"],
            [
                {"line_id": line, "direction": "outbound", "position": 2},
                {"line_id": line, "direction": "inbound", "position": 1},
            ],
        )
        line_response = self.admin.patch(line_url, {"name": "Renamed line"}, format="json")
        self.assertEqual(line_response.status_code, 200, line_response.content)
        self.assertEqual(
            line_response.json()["routes"]["outbound"], [self.first.pk, self.middle.pk]
        )

        detached = self.admin.patch(stop_url, {"placements": []}, format="json")
        self.assertEqual(detached.status_code, 200, detached.content)
        self.assertEqual(detached.json()["placements"], [])
        self.assertEqual(self.public.get(f"/api/v1/stops/{self.middle.pk}/lines").json(), [])
        cleared = self.admin.patch(line_url, {"routes": {}}, format="json")
        self.assertEqual(cleared.status_code, 200, cleared.content)
        self.assertEqual(cleared.json()["routes"], {})
        self.assertEqual(self.snapshot()["lines"][0]["routes"], [])

    def test_failed_placement_patch_rolls_back_earlier_route_and_stop_changes(self):
        first_line = self.create_line("T", {"outbound": [self.first.pk, self.middle.pk]})
        other_line = self.create_line("U", {"outbound": [self.last.pk, self.middle.pk]})
        before = self.snapshot()
        url = f"/api/v1/admin/stops/{self.middle.pk}"

        response = self.admin.patch(
            url,
            {
                "name": "Must not persist",
                "placements": [
                    {"line_id": first_line, "direction": "outbound", "position": 1},
                    {"line_id": other_line, "direction": "outbound", "position": 100},
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIsInstance(response.json()["error"], str)
        self.assertEqual(self.snapshot(), before)
        self.assertIs(self.admin.get(url).json()["is_transfer"], True)

    def test_coordinate_patch_validates_final_pair(self):
        url = f"/api/v1/admin/stops/{self.first.pk}"
        before = self.snapshot()
        for invalid in ({"x": None}, {"x": 176}, {"y": "2"}, {"y": True}):
            with self.subTest(payload=invalid):
                self.assertEqual(self.admin.patch(url, invalid, format="json").status_code, 400)
                self.assertEqual(self.snapshot(), before)

        updated = self.admin.patch(url, {"x": -80.48, "y": 184.12}, format="json")
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual((updated.json()["x"], updated.json()["y"]), (-80.48, 184.12))
        cleared = self.admin.patch(url, {"x": None, "y": None}, format="json")
        self.assertEqual(cleared.status_code, 200, cleared.content)
        public_stop = self.public.get(f"/api/v1/stops/{self.first.pk}").json()
        self.assertEqual((public_stop["x"], public_stop["y"]), (None, None))

    def test_admin_requires_configured_key_even_for_reads(self):
        line = self.create_line("T", {})
        targets = [
            (self.public.get, f"/api/v1/admin/lines/{line}"),
            (self.public.patch, f"/api/v1/admin/stops/{self.middle.pk}"),
            (self.public.delete, f"/api/v1/admin/stops/{self.middle.pk}"),
        ]
        for method, url in targets:
            with self.subTest(url=url, method=method.__name__):
                response = method(url, HTTP_AUTHORIZATION="Bearer wrong-key")
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response["WWW-Authenticate"], "Bearer")
        with patch.dict(os.environ):
            os.environ.pop("ADMIN_API_KEY", None)
            self.assertEqual(self.admin.get("/api/v1/admin/stops").status_code, 401)
        self.assertEqual(self.public.get(f"/api/v1/lines/{line}").status_code, 200)
        self.assertTrue(Stop.objects.filter(pk=self.middle.pk).exists())


class NetworkInitializationContractTests(TestCase):
    def test_initialized_network_remains_empty_after_deleting_everything(self):
        call_command("initialize_network", stdout=StringIO())
        self.assertTrue(Stop.objects.exists())
        self.assertTrue(Line.objects.exists())

        Line.objects.all().delete()
        Stop.objects.all().delete()
        call_command("initialize_network", stdout=StringIO())

        self.assertTrue(NetworkState.objects.get(pk=1).initialized)
        self.assertFalse(Route.objects.exists())
        self.assertEqual(self.client.get("/api/v1/network").json(), {"stops": [], "lines": []})

    def test_existing_custom_stops_are_not_seeded_over(self):
        stop = Stop.objects.create(name="Custom")
        call_command("initialize_network", stdout=StringIO())

        self.assertEqual(list(Stop.objects.values_list("id", "name")), [(stop.pk, "Custom")])
        self.assertFalse(Line.objects.exists())
        self.assertTrue(NetworkState.objects.get(pk=1).initialized)


class ProductCompatibilityTests(TestCase):
    def test_product_crud_preserves_legacy_status_and_payload(self):
        response = self.client.post(
            "/api/product", {"name": "Coffee", "cost": 25}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 200, response.content)
        product = response.json()
        self.assertEqual(product, {"id": product["id"], "name": "Coffee", "cost": 25})
        detail_url = f"/api/product/{product['id']}"

        updated = self.client.put(
            detail_url, {"name": "Tea", "cost": 20}, content_type="application/json"
        )
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual(
            self.client.get("/api/product").json(),
            [
                {"id": product["id"], "name": "Tea", "cost": 20},
            ],
        )

        for _ in range(2):
            deleted = self.client.delete(detail_url)
            self.assertEqual(deleted.status_code, 200)
            self.assertEqual(
                deleted.json(), {"message": "Product was deleted permanently from DB."}
            )
        self.assertEqual(self.client.get("/api/product").json(), [])
        missing = self.client.put(
            detail_url, {"name": "Tea", "cost": 20}, content_type="application/json"
        )
        self.assertEqual(missing.status_code, 404)
