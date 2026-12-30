"""Public timetable contracts, admin edits and constraints on disposable databases."""

from datetime import datetime
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Line, NetworkState, Route, RouteStop, Stop, StopTime, Trip, Vehicle
from .timetable import PRAGUE, active_at, trips


class LoopTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.line = Line.objects.create(number="X", name="Okruh", color="#abcd12", type="bus")
        cls.first = Stop.objects.create(name="Náměstí", image_url="/images/namesti.jpg")
        other = Stop.objects.create(name="Most")
        route = Route.objects.create(line=cls.line, direction="outbound")
        cls.trip = Trip.objects.create(route=route, vehicle=Vehicle.objects.create(code="X1"))
        # Insert out of order. The first stop also occurs mid-trip and at the terminus.
        for pos in (5, 3, 1, 4, 2):
            occurrence = RouteStop.objects.create(
                route=route, position=pos, stop=cls.first if pos % 2 else other
            )
            minute = 1431 + (pos - 1) * 5
            StopTime.objects.create(
                trip=cls.trip, route_stop=occurrence, arrival_time=minute, departure_time=minute + 1
            )

    def test_summary_matches_detail_and_directions_keep_distinct_contracts(self):
        (summary,) = self.client.get(f"/api/v1/lines/{self.line.pk}/trips").json()
        detail = self.client.get(f"/api/v1/trips/{self.trip.pk}").json()
        ordered = detail.pop("stops")
        self.assertEqual(detail, summary)
        self.assertEqual(summary["route_id"], self.trip.route_id)
        self.assertEqual(summary["line"]["id"], self.line.pk)
        self.assertEqual(summary["direction"], "outbound")
        (route,) = self.client.get(f"/api/v1/lines/{self.line.pk}").json()["routes"]
        self.assertEqual(route["direction"], self.first.name)
        self.assertEqual([s["stop_order"] for s in ordered], [1, 2, 3, 4, 5])
        self.assertEqual([s["stop"]["id"] for s in ordered], [s["id"] for s in route["stops"]])
        self.assertEqual(summary["origin"]["image_url"], "http://testserver/images/namesti.jpg")
        self.assertIsNone(ordered[1]["stop"]["image_url"])

    def test_only_final_occurrence_excluded_and_departures_sorted_across_midnight(self):
        rows = self.client.get(f"/api/v1/stops/{self.first.pk}/departures").json()
        self.assertEqual(
            [(r["trip_id"], r["departure_day_offset"], r["departure_time"]) for r in rows],
            [(self.trip.pk, 0, "23:52"), (self.trip.pk, 1, "00:02")],
        )

    def test_empty_lists_for_existing_entities_after_trip_deletion(self):
        self.trip.delete()
        self.assertFalse(StopTime.objects.exists())
        for path in (f"lines/{self.line.pk}/trips", f"stops/{self.first.pk}/departures"):
            self.assertEqual(self.client.get("/api/v1/" + path).json(), [])

    def test_invalid_missing_and_read_only(self):
        for template in ("lines/{}/trips", "trips/{}", "stops/{}/departures"):
            path = "/api/v1/" + template
            for value, expected in (
                ("x", 400),
                ("0", 400),
                ("-1", 400),
                (2**63, 400),
                (2**62, 404),
            ):
                with self.subTest(path=path, value=value):
                    response = self.client.get(path.format(value))
                    self.assertEqual(response.status_code, expected)
                    self.assertIsInstance(response.json()["error"], str)
            self.assertEqual(self.client.post(path.format(1)).status_code, 405)

    def test_database_guards_even_when_model_save_is_bypassed(self):
        row = StopTime.objects.first()
        with self.assertRaises(IntegrityError), transaction.atomic():
            StopTime.objects.bulk_create(
                [
                    StopTime(
                        trip=self.trip, route_stop=row.route_stop, arrival_time=5, departure_time=6
                    )
                ]
            )
        for arrival, departure in ((12, 11), (2879, 2880)):
            with (
                self.subTest(arrival=arrival),
                self.assertRaises(IntegrityError),
                transaction.atomic(),
            ):
                StopTime.objects.filter(pk=row.pk).update(
                    arrival_time=arrival, departure_time=departure
                )
        self.assertEqual(StopTime.objects.count(), 5)


class ScheduleLifecycleTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("initialize_network", stdout=StringIO())

    def test_each_trip_covers_its_route_once_in_sequence(self):
        expected = {}
        for route_id, pk in RouteStop.objects.values_list("route_id", "pk"):
            expected.setdefault(route_id, []).append(pk)
        for trip in trips():
            with self.subTest(trip=trip.pk):
                self.assertEqual([r.route_stop_id for r in trip.schedule], expected[trip.route_id])
                for a, b in zip(trip.schedule, trip.schedule[1:]):
                    self.assertLessEqual(a.departure_time, b.arrival_time)

    def test_minute_turnaround_preserves_vehicle_and_switches_trip(self):
        def bus(minute):
            vehicles = active_at(datetime(2026, 12, 21, 15, minute, tzinfo=PRAGUE))
            return next(v for v in vehicles if v["code"] == "C2")

        self.assertEqual(bus(56)["state"], "moving")
        waiting = bus(57)
        self.assertEqual(waiting["state"], "layover")
        self.assertEqual(waiting["current"]["id"], 302001)
        self.assertEqual(waiting["next"]["id"], 301005)
        self.assertEqual(bus(58)["current"], waiting["next"])

    @patch.dict("os.environ", ADMIN_API_KEY="test-only")
    def test_replacing_one_direction_invalidates_only_that_schedule(self):
        admin = APIClient()
        admin.credentials(HTTP_AUTHORIZATION="Bearer test-only")
        line = Line.objects.get(number="A")
        url = f"/api/v1/admin/lines/{line.pk}"
        original = admin.get(url).json()["routes"]

        def update(routes):
            return admin.patch(url, {"routes": routes}, format="json").status_code

        self.assertEqual(update(original), 200)
        self.assertTrue(Trip.objects.filter(pk=101001).exists())
        self.assertEqual(update({**original, "outbound": [999999]}), 400)
        self.assertTrue(Trip.objects.filter(pk=101001).exists())
        ids = original["outbound"][1:]
        self.assertEqual(update({**original, "outbound": ids}), 200)
        call_command("initialize_network", stdout=StringIO())
        self.assertEqual(self.client.get("/api/v1/trips/101001").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/trips/102001").status_code, 200)
        snapshot = self.client.get("/api/v1/network").json()
        public = next(item for item in snapshot["lines"] if item["id"] == line.pk)
        route = next(r for r in public["routes"] if r["direction"] == "Stack Garden")
        self.assertEqual([s["id"] for s in route["stops"]], ids)

    def test_failed_import_rolls_back_and_can_be_retried_on_existing_network(self):
        Vehicle.objects.all().delete()
        NetworkState.objects.update(timetable_initialized=False)
        with patch.object(StopTime.objects, "bulk_create", side_effect=CommandError("test")):
            with self.assertRaises(CommandError):
                call_command("initialize_network", stdout=StringIO())
        self.assertFalse(NetworkState.objects.get(pk=1).timetable_initialized)
        self.assertFalse(Trip.objects.exists())
        self.assertFalse(Vehicle.objects.exists())
        call_command("initialize_network", stdout=StringIO())
        self.assertTrue(Trip.objects.filter(pk=101001).exists())

    def test_incompatible_existing_network_is_preserved_and_marked_checked(self):
        Vehicle.objects.all().delete()
        NetworkState.objects.update(timetable_initialized=False)
        Stop.objects.filter(name="West Gate").update(name="Vlastní název")
        output = StringIO()
        call_command("initialize_network", stdout=output)
        self.assertIn("Odlišná trasa A", output.getvalue())
        self.assertTrue(NetworkState.objects.get(pk=1).timetable_initialized)
        self.assertTrue(Stop.objects.filter(name="Vlastní název").exists())
        self.assertFalse(Trip.objects.exists())

    def test_midnight_uses_previous_service_day_and_real_dates(self):
        now = datetime(2026, 12, 22, 0, 5, tzinfo=PRAGUE)
        active = next(v for v in active_at(now) if v["code"] == "C1")
        current = active["current"]
        self.assertEqual(current["id"], 301007)
        start = datetime.fromtimestamp(current["stops"][0]["departure"] / 1000, PRAGUE)
        end = datetime.fromtimestamp(current["stops"][-1]["arrival"] / 1000, PRAGUE)
        self.assertEqual(start, datetime(2026, 12, 21, 23, 52, tzinfo=PRAGUE))
        self.assertEqual(end, datetime(2026, 12, 22, 0, 14, tzinfo=PRAGUE))
        self.assertGreater(active["next"]["stops"][0]["departure"], current["stops"][-1]["arrival"])
