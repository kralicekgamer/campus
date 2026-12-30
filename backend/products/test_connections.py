from django.test import TestCase

from .models import Line, Route, RouteStop, Stop, StopTime, Trip, Vehicle


class ConnectionTests(TestCase):
    url = "/api/v1/connections"

    def setUp(self):
        self.stops = {s: Stop.objects.create(name=s) for s in "ABCD"}
        self.query = {
            "from": self.stops["A"].pk,
            "to": self.stops["D"].pk,
            "date": "2026-12-31",
            "time": "10:00",
        }

    def ride(self, names, *times):
        number = str(Line.objects.count() + 1)
        line = Line.objects.create(number=number, name=number, color="#123456", type="bus")
        route = Route.objects.create(line=line, direction="outbound")
        trip = Trip.objects.create(route=route, vehicle=Vehicle.objects.create(code=number))
        for i, (name, minute) in enumerate(zip(names, times, strict=True), 1):
            stop = RouteStop.objects.create(route=route, position=i, stop=self.stops[name])
            StopTime.objects.create(
                trip=trip, route_stop=stop, arrival_time=minute, departure_time=minute
            )
        return trip.pk

    def search(self, **params):
        return self.client.get(self.url, self.query | params).json()

    def test_transfers_and_midnight(self):
        first = self.ride("AB", 1430, 1441)
        self.ride("BC", 5, 10)
        second = self.ride("BC", 6, 12)
        third = self.ride("CD", 17, 25)
        result = self.search()["results"][0]
        self.assertEqual([leg["trip_id"] for leg in result["legs"]], [first, second, third])
        self.assertEqual(result["duration"], 35)
        self.assertEqual(result["arrival_time"], "00:25")
        self.assertEqual(result["arrival_day_offset"], 1)
        self.assertEqual(result["legs"][1]["wait"], 5)
        self.assertEqual(result["legs"][1]["service_date"], "2027-01-01")

    def test_keep_slower_direct_but_skip_dominated_journey(self):
        self.ride("AD", 600, 660)
        self.ride("AB", 601, 610)
        self.ride("AB", 602, 610)
        self.ride("BD", 615, 620)
        self.ride("AD", 603, 640)
        rows = self.search()["results"]
        self.assertEqual([r["departure_time"] for r in rows[:2]], ["10:02", "10:03"])
        self.assertEqual(rows[2]["departure_day_offset"], 1)

    def test_repeated_stop_paging_and_exact_departure(self):
        for minute in range(600, 660, 5):
            self.ride("ABACD", minute - 8, minute - 6, minute, minute + 2, minute + 4)
        page = self.search()
        self.assertEqual(len(page["results"]), 5)
        self.assertEqual(page["results"][0]["legs"][0]["stops"][0]["stop_order"], 3)
        self.assertEqual(
            self.search(cursor=page["earlier"])["results"][-1]["departure_day_offset"], -1
        )
        later = self.search(cursor=page["later"])
        self.assertEqual(later["results"][0]["departure_time"], "10:25")
        self.assertEqual(self.search(cursor=later["earlier"]), page)

    def test_empty_and_invalid(self):
        self.assertEqual(self.search()["results"], [])
        for key, value in [
            ("time", "25:00"),
            ("date", "2026-02-29"),
            ("cursor", "x"),
            ("from", self.query["to"]),
            ("to", -1),
        ]:
            self.assertEqual(self.client.get(self.url, self.query | {key: value}).status_code, 400)
        self.assertEqual(self.client.get(self.url, self.query | {"to": 999999}).status_code, 404)
