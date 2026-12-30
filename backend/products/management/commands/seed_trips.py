from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from products.models import Route, StopTime, Trip, Vehicle
from products.schedule import BLOCKS, generated, read, rotation, sources


class IncompatibleNetwork(CommandError):
    pass


class Command(BaseCommand):
    help = "Načte jízdní řády pro výchozí síť a doplní denní oběhy."

    @transaction.atomic
    def handle(self, *args, **options):
        if Trip.objects.exists():
            return
        routes = {}
        for line in read("lines"):
            for i, direction in enumerate(("outbound", "inbound")):
                route = Route.objects.filter(
                    line__number=line["number"], direction=direction
                ).first()
                stops = list(route.route_stops.select_related("stop")) if route else []
                names = [s.stop.name for s in stops]
                if names != line["stops"][:: (-1 if i else 1)]:
                    raise IncompatibleNetwork(
                        f"Jízdní řády přeskočeny. Odlišná trasa {line['number']} {direction}."
                    )
                routes[line["number"], i] = route, stops, names
        source = sources()
        trips, times = [], []
        for code in BLOCKS:
            bus, _ = Vehicle.objects.get_or_create(code=code)
            line = code[0]
            for start, direction, key in rotation(code, source):
                route, stops, names = routes[line, direction]
                if key:
                    _, _, clock, expected, ref = source[key]
                    if names != expected:
                        raise CommandError(f"Nesouhlasí zastávky spoje {key}")
                else:
                    ref = None
                    clock = generated(line, direction, start, source)
                pk = key or 1000000 + list(BLOCKS).index(code) * 10000 + start
                trip = Trip(
                    id=pk, route=route, vehicle=bus, source_trip_id=ref, is_generated=not key
                )
                trips.append(trip)
                previous = -1
                for stop, (arrival, departure) in zip(stops, clock, strict=True):
                    if not previous <= arrival <= departure:
                        raise CommandError(f"Chybné časy spoje {pk}")
                    previous = departure
                    row = StopTime(
                        trip=trip, route_stop=stop, arrival_time=arrival, departure_time=departure
                    )
                    row.clean()
                    times.append(row)
        Trip.objects.bulk_create(trips)
        StopTime.objects.bulk_create(times)
        self.stdout.write(f"Načteno {len(trips)} spojů a {len(times)} časů.")
