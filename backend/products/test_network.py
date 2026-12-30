from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Line, Stop


@patch.dict("os.environ", ADMIN_API_KEY="network-test")
class NetworkTests(TestCase):
    stops = "/api/v1/admin/stops"
    lines = "/api/v1/admin/lines"

    def setUp(self):
        self.api = APIClient()
        self.api.credentials(HTTP_AUTHORIZATION="Bearer network-test")
        self.initialize()

    def initialize(self):
        call_command("initialize_network", stdout=StringIO())

    def create(self, url, data):
        response = self.api.post(url, data, format="json")
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    def test_insert_and_remove(self):
        line = Line.objects.get(number="B")
        url = f"{self.lines}/{line.pk}"
        old = self.api.get(url).json()
        placements = [
            {"line_id": line.pk, "direction": d, "position": p}
            for d, p in [("outbound", 3), ("inbound", 6)]
        ]
        stop = self.create(
            self.stops,
            dict(name="Brikule", x=41, y=34, has_wifi=True, has_bench=True, placements=placements),
        )
        self.assertCountEqual(stop["placements"], placements)
        pk = stop["id"]
        current = self.api.get(url).json()["routes"]
        self.assertEqual(current["outbound"][2], pk)
        self.assertEqual(current["inbound"], current["outbound"][::-1])
        self.assertEqual(
            self.api.patch(f"{self.stops}/{pk}", {"x": 42}, format="json").json()["x"], 42
        )
        self.assertEqual(self.api.delete(f"{self.stops}/{pk}").status_code, 204)
        self.assertEqual(self.api.get(url).json(), old)
        for route in line.routes.all():
            self.assertEqual(
                list(route.route_stops.values_list("position", flat=True)), list(range(1, 8))
            )

    def test_line(self):
        line = self.create(
            self.lines,
            dict(
                number="E", name="Test", type="bus", color="#983BFF", routes={"outbound": [1, 2, 7]}
            ),
        )
        self.assertEqual(line["routes"]["inbound"], [7, 2, 1])
        url = f"{self.lines}/{line['id']}"
        self.assertTrue(self.api.get(self.stops + "/1").json()["is_transfer"])
        for inbound in ([7, 3, 1], None, "reverse"):
            result = self.api.patch(
                url, {"routes": {"outbound": [1, 7], "inbound": inbound}}, format="json"
            )
            self.assertEqual(
                result.json()["routes"]["inbound"], [7, 1] if inbound == "reverse" else inbound
            )
        self.assertEqual(self.api.delete(url).status_code, 204)
        self.assertFalse(Stop.objects.get(pk=1).is_transfer)
        self.assertEqual(Stop.objects.count(), 21)

    def test_validation_and_rollback(self):
        for data in [
            {"x": 1},
            {"placements": [{"line_id": 1, "position": 999, "direction": "outbound"}]},
            {"placements": [{"line_id": 999, "position": 1, "direction": "outbound"}]},
        ]:
            self.assertEqual(
                self.api.post(self.stops, {"name": "Invalid", **data}, format="json").status_code,
                400,
            )
        self.assertEqual(Stop.objects.count(), 21)
        url = self.lines + "/" + str(Line.objects.first().pk)
        before = self.api.get(url).json()
        response = self.api.patch(
            url, {"name": "Lost", "routes": {"outbound": [999]}}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.api.get(url).json(), before)

    def test_auth_and_restart(self):
        for url in (self.stops, self.lines):
            self.assertEqual(self.client.get(url).status_code, 401)
            self.assertEqual(self.client.post(url, {}).status_code, 401)
        self.api.delete(self.stops + "/1")
        self.api.delete(self.lines + "/" + str(Line.objects.get(number="B").pk))
        self.initialize()
        data = self.client.get("/api/v1/network").json()
        self.assertEqual(len(data["stops"]), 20)
        self.assertEqual([line["number"] for line in data["lines"]], ["A", "C", "D"])
