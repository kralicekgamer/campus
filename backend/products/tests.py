from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.db import IntegrityError, OperationalError, connection, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Line, Route, RouteStop, Stop


class TeamApiTests(TestCase):
    def test_team_endpoint_returns_migrated_team_and_members(self):
        response = APIClient().get("/api/team")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "name": "Kernel Panic",
                "members": [
                    {"name": "Matěj Adamec"},
                    {"name": "Ondřej Haluška"},
                    {"name": "Roman Vítek"},
                ],
            },
        )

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

ADMIN_API_KEY = "test-key"


@patch.dict("os.environ", ADMIN_API_KEY=ADMIN_API_KEY)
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
        self.assertEqual(
            created.json(),
            {
                "id": stop_id,
                **STOP_PAYLOAD,
                "x": None,
                "y": None,
                "has_wifi": False,
                "is_on_request": False,
            },
        )

        self.assertEqual(self.client.get(f"/api/v1/stops/{stop_id}").json()["name"], "Cejl")
        self.assertIn(stop_id, [s["id"] for s in self.client.get("/api/v1/stops").json()])

        replaced = self.client.put(
            f"/api/v1/stops/{stop_id}",
            {
                "name": "Nový Cejl",
                "wheelchair_accessible": False,
                "has_shelter": False,
                "has_ticket_machine": True,
            },
            format="json",
            **self.admin_headers,
        )
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(
            replaced.json(),
            {
                "id": stop_id,
                "name": "Nový Cejl",
                "image_url": None,
                "wheelchair_accessible": False,
                "has_shelter": False,
                "has_ticket_machine": True,
                "x": None,
                "y": None,
                "has_wifi": False,
                "is_on_request": False,
            },
        )

        deleted = self.client.delete(f"/api/v1/stops/{stop_id}", **self.admin_headers)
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
                    url = f"/api/v1/stops/{stop.pk}" if method != "post" else "/api/v1/stops"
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

        self.assertEqual(Stop.objects.count(), 21)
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
            list(
                Stop.objects.filter(is_on_request=True).order_by("id").values_list("id", flat=True)
            ),
            [5, 10, 12, 13],
        )

        public = Path(__file__).resolve().parents[2] / "frontend" / "public"
        if public.exists():  # frontend isn't in the backend Docker image
            for s in Stop.objects.all():
                if not s.image_url:
                    self.assertGreaterEqual(s.id, 16)
                    continue
                self.assertTrue((public / s.image_url.lstrip("/")).exists(), s.image_url)


# Expected default routes including the West Gate extension.
DEFAULT_LINES = {
    "A": (
        "Green Line",
        [
            "West Gate",
            "Turing Terminal",
            "Ada Exchange",
            "Pixel Park",
            "Byte Square",
            "Stack Garden",
        ],
    ),
    "B": (
        "Yellow Line",
        [
            "Hopper Hall",
            "Ada Exchange",
            "Compiler Court",
            "Kernel Hub",
            "Syntax Square",
            "Lambda Lane",
            "Campus Gate",
        ],
    ),
    "C": (
        "Red Line",
        [
            "Edison East",
            "Notebook Quay",
            "Kernel Hub",
            "Library Loop",
            "Byte Square",
            "Quantum Commons",
        ],
    ),
    "D": (
        "Purple Line",
        [
            "Nova Gate",
            "Cloud Labs",
            "Neon Plaza",
            "Kernel Hub",
            "Buffer Square",
            "Cache Park",
            "West Gate",
        ],
    ),
}


class LineSeedTests(TestCase):
    def setUp(self):
        call_command("seed_stops", stdout=StringIO())
        call_command("seed_lines", stdout=StringIO())

    def route_stop_names(self, number, direction):
        route = Route.objects.get(line__number=number, direction=direction)
        return [rs.stop.name for rs in route.route_stops.order_by("position")]

    def test_every_line_has_both_directions_with_stops_in_map_order(self):
        self.assertEqual(
            sorted(Line.objects.values_list("number", flat=True)), ["A", "B", "C", "D"]
        )
        for number, (name, stops) in DEFAULT_LINES.items():
            line = Line.objects.get(number=number)
            self.assertEqual(line.name, name)
            self.assertEqual(line.type, "bus")
            self.assertRegex(line.color, r"^#[0-9A-Fa-f]{6}$")
            self.assertEqual(self.route_stop_names(number, "outbound"), stops)
            self.assertEqual(self.route_stop_names(number, "inbound"), stops[::-1])

    def test_positions_start_at_one_and_are_consecutive(self):
        for route in Route.objects.all():
            positions = list(
                route.route_stops.order_by("position").values_list("position", flat=True)
            )
            self.assertEqual(positions, list(range(1, len(positions) + 1)))

    def test_seeding_twice_does_not_duplicate(self):
        call_command("seed_lines", stdout=StringIO())
        self.assertEqual(Line.objects.count(), 4)
        self.assertEqual(Route.objects.count(), 8)
        self.assertEqual(RouteStop.objects.count(), 2 * (6 + 7 + 6 + 7))


class LineApiTests(TestCase):
    def setUp(self):
        call_command("seed_stops", stdout=StringIO())
        call_command("seed_lines", stdout=StringIO())
        self.client = APIClient()

    def test_list_returns_lines_from_database(self):
        response = self.client.get("/api/v1/lines")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual([line["number"] for line in body], ["A", "B", "C", "D"])
        for line in body:
            self.assertEqual(set(line), {"id", "number", "name", "type", "color"})
        Line.objects.filter(number="C").update(name="Changed in DB")
        self.assertEqual(self.client.get("/api/v1/lines").json()[2]["name"], "Changed in DB")

    def test_detail_returns_routes_named_after_their_terminus(self):
        line = Line.objects.get(number="A")
        response = self.client.get(f"/api/v1/lines/{line.id}")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["number"], "A")
        self.assertEqual(body["name"], "Green Line")
        outbound = Route.objects.get(line=line, direction="outbound")
        inbound = Route.objects.get(line=line, direction="inbound")
        self.assertEqual(
            [(r["id"], r["direction"]) for r in body["routes"]],
            [
                (outbound.id, "Stack Garden"),
                (inbound.id, "West Gate"),
            ],
        )
        for route in body["routes"]:
            self.assertEqual(set(route), {"id", "direction", "stops"})

    def test_detail_lists_route_stops_in_stored_order(self):
        line = Line.objects.get(number="A")
        routes = self.client.get(f"/api/v1/lines/{line.id}").json()["routes"]
        expected = DEFAULT_LINES["A"][1]

        self.assertEqual([s["name"] for s in routes[0]["stops"]], expected)
        self.assertEqual([s["name"] for s in routes[1]["stops"]], expected[::-1])
        for route in routes:
            self.assertEqual(
                [s["position"] for s in route["stops"]], list(range(1, len(expected) + 1))
            )
            for s in route["stops"]:
                self.assertEqual(Stop.objects.get(pk=s["id"]).name, s["name"])

    def test_stop_lines_returns_each_serving_line_once(self):
        ada = Stop.objects.get(name="Ada Exchange")
        response = self.client.get(f"/api/v1/stops/{ada.id}/lines")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual([line["number"] for line in body], ["A", "B"])
        self.assertEqual(set(body[0]), {"id", "number", "name", "type", "color"})

    def test_stop_lines_for_every_stop_matches_the_map(self):
        for stop in Stop.objects.all():
            expected = sorted(n for n, (_, stops) in DEFAULT_LINES.items() if stop.name in stops)
            numbers = [
                line["number"] for line in self.client.get(f"/api/v1/stops/{stop.id}/lines").json()
            ]
            self.assertEqual(numbers, expected, stop.name)

    def test_stop_lines_for_unknown_or_invalid_stop(self):
        self.assertEqual(self.client.get("/api/v1/stops/999999/lines").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/stops/abc/lines").status_code, 400)
        self.assertIn("error", self.client.get("/api/v1/stops/999999/lines").json())

    def test_unknown_line_returns_swagger_error(self):
        response = self.client.get("/api/v1/lines/999999")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"error": "Line not found"})

    def test_invalid_line_id_returns_error(self):
        for bad_id in ["abc", "0", "-1"]:
            response = self.client.get(f"/api/v1/lines/{bad_id}")
            self.assertIn(response.status_code, (400, 404))
            self.assertIn("error", response.json())


class RouteDatabaseConstraintTests(TestCase):
    """Raw SQL inserts, so neither Django's choices nor a serializer can hide a missing constraint."""

    def setUp(self):
        self.line = Line.objects.create(number="T", name="Test", type="metro", color="#000000")

    def insert_route(self, line_id, direction):
        with transaction.atomic(), connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO products_route (line_id, direction) VALUES (%s, %s)",
                [line_id, direction],
            )
            # SQLite checks foreign keys only at commit; force the check inside this block.
            connection.check_constraints(table_names=["products_route"])

    def test_outbound_and_inbound_are_accepted(self):
        self.insert_route(self.line.id, "outbound")
        self.insert_route(self.line.id, "inbound")
        self.assertEqual(Route.objects.filter(line=self.line).count(), 2)

    def test_other_directions_are_rejected_by_the_database(self):
        for direction in ["sideways", "", "Stack Garden", "OUTBOUND", "outbound "]:
            with self.subTest(direction=direction), self.assertRaises(IntegrityError):
                self.insert_route(self.line.id, direction)
        self.assertFalse(Route.objects.filter(line=self.line).exists())

    def test_route_requires_an_existing_line(self):
        for line_id in [None, 999999]:
            with self.subTest(line_id=line_id), self.assertRaises(IntegrityError):
                self.insert_route(line_id, "outbound")


LINE_PAYLOAD = {"number": "42", "name": "Campus Express", "type": "bus", "color": "#4F46E5"}


@patch.dict("os.environ", ADMIN_API_KEY=ADMIN_API_KEY)
class LineWriteApiTests(TestCase):
    """POST/PUT/DELETE /api/v1/lines from Lines.yaml (admin bearer key)."""

    def setUp(self):
        self.client = APIClient()
        self.admin = {"HTTP_AUTHORIZATION": f"Bearer {ADMIN_API_KEY}"}

    def create(self, payload=LINE_PAYLOAD, **headers):
        return self.client.post("/api/v1/lines", payload, format="json", **(headers or self.admin))

    def test_create_read_update_delete(self):
        created = self.create()
        self.assertEqual(created.status_code, 201)
        body = created.json()
        self.assertEqual(set(body), {"id", "number", "name", "type", "color"})
        self.assertEqual({k: body[k] for k in LINE_PAYLOAD}, LINE_PAYLOAD)
        line_id = body["id"]

        detail = self.client.get(f"/api/v1/lines/{line_id}")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json(), {**body, "routes": []})
        self.assertIn(body, self.client.get("/api/v1/lines").json())

        changed = {"number": "42X", "name": "Night Express", "type": "tram", "color": "#00aa11"}
        updated = self.client.put(f"/api/v1/lines/{line_id}", changed, format="json", **self.admin)
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json(), {"id": line_id, **changed})
        self.assertEqual(
            self.client.get(f"/api/v1/lines/{line_id}").json()["name"], "Night Express"
        )

        deleted = self.client.delete(f"/api/v1/lines/{line_id}", **self.admin)
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(deleted.content, b"")
        self.assertEqual(self.client.get(f"/api/v1/lines/{line_id}").status_code, 404)
        self.assertEqual(
            self.client.delete(f"/api/v1/lines/{line_id}", **self.admin).json(),
            {"error": "Line not found"},
        )

    def test_ids_are_generated_by_the_server(self):
        first = self.create({**LINE_PAYLOAD, "id": 777}).json()
        second = self.create({**LINE_PAYLOAD, "number": "43"}).json()
        for line in (first, second):
            self.assertIsInstance(line["id"], int)
            self.assertGreaterEqual(line["id"], 1)
        self.assertNotEqual(first["id"], 777)
        self.assertNotEqual(first["id"], second["id"])

    def test_writes_without_valid_admin_key_are_unauthorized(self):
        line = Line.objects.create(number="9", name="Keep", type="bus", color="#000000")
        for headers in [
            {},
            {"HTTP_AUTHORIZATION": "Bearer wrong"},
            {"HTTP_AUTHORIZATION": ADMIN_API_KEY},
        ]:
            with self.subTest(headers=headers):
                requests = [
                    self.client.post("/api/v1/lines", LINE_PAYLOAD, format="json", **headers),
                    self.client.put(
                        f"/api/v1/lines/{line.id}", LINE_PAYLOAD, format="json", **headers
                    ),
                    self.client.delete(f"/api/v1/lines/{line.id}", **headers),
                    self.client.put("/api/v1/lines/999999", LINE_PAYLOAD, format="json", **headers),
                ]
                for response in requests:
                    self.assertEqual(response.status_code, 401)
                    self.assertEqual(response.json(), {"error": "Unauthorized"})
        line.refresh_from_db()
        self.assertEqual(line.name, "Keep")
        self.assertEqual(Line.objects.count(), 1)
        self.assertEqual(self.client.get("/api/v1/lines").status_code, 200)

    def test_invalid_payloads_return_400_error(self):
        invalid = [
            {k: v for k, v in LINE_PAYLOAD.items() if k != "name"},
            {**LINE_PAYLOAD, "color": "red"},
            {**LINE_PAYLOAD, "color": "#12345"},
            {**LINE_PAYLOAD, "number": 42},
            {**LINE_PAYLOAD, "number": "x" * 21},
            {**LINE_PAYLOAD, "name": "x" * 256},
            {**LINE_PAYLOAD, "type": "x" * 51},
            {**LINE_PAYLOAD, "name": ""},
        ]
        for payload in invalid:
            with self.subTest(payload=payload):
                response = self.create(payload)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(set(response.json()), {"error"})
        self.assertEqual(Line.objects.count(), 0)
        bad_json = self.client.post(
            "/api/v1/lines", "{", content_type="application/json", **self.admin
        )
        self.assertEqual(bad_json.status_code, 400)
        self.assertIn("error", bad_json.json())

    def test_duplicate_number_is_rejected(self):
        self.create()
        response = self.create()
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.json())

    def test_update_and_delete_unknown_line_return_404(self):
        self.assertEqual(
            self.client.put(
                "/api/v1/lines/999999", LINE_PAYLOAD, format="json", **self.admin
            ).json(),
            {"error": "Line not found"},
        )
        response = self.client.delete("/api/v1/lines/999999", **self.admin)
        self.assertEqual(response.status_code, 404)

    def test_put_requires_all_fields(self):
        line = self.create().json()
        response = self.client.put(
            f"/api/v1/lines/{line['id']}", {"name": "Only name"}, format="json", **self.admin
        )
        self.assertEqual(response.status_code, 400)

    def test_deleting_a_seeded_line_removes_its_routes(self):
        call_command("seed_stops", stdout=StringIO())
        call_command("seed_lines", stdout=StringIO())
        line = Line.objects.get(number="A")
        self.assertEqual(
            self.client.delete(f"/api/v1/lines/{line.id}", **self.admin).status_code, 204
        )
        self.assertFalse(Route.objects.filter(line_id=line.id).exists())
        self.assertFalse(RouteStop.objects.filter(route__line_id=line.id).exists())
