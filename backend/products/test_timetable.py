from datetime import datetime
from io import StringIO

from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import TestCase

from .models import Line, RouteStop, StopTime, Trip, Vehicle
from .schedule import minutes, read
from .timetable import PRAGUE, active_at, trips


class TimetableTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("initialize_network", stdout=StringIO())

    def test_seed(self):
        count = Trip.objects.count()
        call_command("initialize_network", stdout=StringIO())
        call_command("seed_trips", stdout=StringIO())
        self.assertEqual(Trip.objects.count(), count)
        self.assertEqual(Trip.objects.filter(is_generated=False).count(), 16)
        self.assertEqual(Vehicle.objects.count(), 8)
        actual = {
            (r.trip_id, r.route_stop.stop.name): (r.arrival_time, r.departure_time)
            for r in StopTime.objects.filter(trip__is_generated=False).select_related(
                "route_stop__stop"
            )
        }
        self.assertEqual(len(actual), 102)
        for row in read("stop_times"):
            self.assertEqual(
                actual[row["trip_id"], row["stop_name"]],
                (minutes(row["arrival_time"]), minutes(row["departure_time"])),
            )
        self.assertEqual(actual[101001, "West Gate"], (416, 416))

    def test_cycles(self):
        all_trips = list(trips())
        for vehicle in Vehicle.objects.all():
            block = sorted(
                [t for t in all_trips if t.vehicle_id == vehicle.pk],
                key=lambda t: t.schedule[0].departure_time,
            )
            daily = [
                (day + t.schedule[0].departure_time, day + t.schedule[-1].arrival_time, t)
                for day in (0, 1440)
                for t in block
            ]
            for (_, end, t), (start, _, following) in zip(daily, daily[1:]):
                self.assertGreater(start, end)
                self.assertNotEqual(t.route.direction, following.route.direction)
                self.assertEqual(
                    t.schedule[-1].route_stop.stop_id, following.schedule[0].route_stop.stop_id
                )
                if vehicle.code.endswith("1"):
                    self.assertLessEqual(start - end, 20)
        for h, m, expected in [(0, 5, 4), (7, 0, 8), (15, 58, 8), (22, 49, 5), (23, 10, 4)]:
            active = list(active_at(datetime(2026, 12, 21, h, m, tzinfo=PRAGUE)))
            self.assertEqual(len(active), expected)
            if h == 0:
                self.assertIn(301007, [v["current"]["id"] for v in active])

    def test_api(self):
        url = "/api/v1/"
        detail = self.client.get(url + "trips/301007").json()
        last = detail["stops"][-1]
        self.assertEqual((last["arrival_time"], last["arrival_day_offset"]), ("00:14", 1))
        departures = self.client.get(url + f"stops/{last['stop']['id']}/departures").json()
        ids = {d["trip_id"] for d in departures}
        self.assertNotIn(301007, ids)
        self.assertIn(302001, ids)
        order = [(d["departure_day_offset"], d["departure_time"]) for d in departures]
        self.assertEqual(order, sorted(order))
        line = Line.objects.get(number="D")
        self.assertEqual(
            {r["direction"] for r in self.client.get(url + f"lines/{line.pk}/trips").json()},
            {"outbound", "inbound"},
        )
        self.assertEqual(self.client.get(url + "trips/no").status_code, 400)
        self.assertEqual(self.client.get(url + "trips/999").status_code, 404)
        self.assertTrue(self.client.get(url + "vehicles/active").json()["vehicles"])

    def test_wrong_route(self):
        row = StopTime.objects.select_related("trip").first()
        row.route_stop = RouteStop.objects.exclude(route_id=row.trip.route_id).first()
        with self.assertRaises(ValidationError):
            row.save()

    def test_missing_relations_report_field_errors(self):
        row = StopTime(arrival_time=60, departure_time=61)
        with self.assertRaises(ValidationError) as caught:
            row.full_clean()
        self.assertIn("trip", caught.exception.message_dict)
        self.assertIn("route_stop", caught.exception.message_dict)
