import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from products.models import Line, Route, RouteStop, Stop

DATA_PATH = Path(__file__).resolve().parents[2] / "data" / "lines.json"


class Command(BaseCommand):
    help = "Create or update lines and their routes from products/data/lines.json (run after seed_stops)."

    @transaction.atomic
    def handle(self, *args, **options):
        with DATA_PATH.open(encoding="utf-8") as f:
            lines = json.load(f)["lines"]

        stops_by_name = {stop.name: stop for stop in Stop.objects.all()}
        missing = sorted({name for line in lines for name in line["stops"]} - stops_by_name.keys())
        if missing:
            raise CommandError(f"Unknown stops in lines.json (run seed_stops first?): {', '.join(missing)}")

        for data in lines:
            line, _ = Line.objects.update_or_create(
                number=data["number"],
                defaults={"name": data["name"], "type": data["type"], "color": data["color"]},
            )
            outbound = [stops_by_name[name] for name in data["stops"]]
            for direction, stops in ((Route.OUTBOUND, outbound), (Route.INBOUND, outbound[::-1])):
                route, _ = Route.objects.get_or_create(line=line, direction=direction)
                route.route_stops.all().delete()
                RouteStop.objects.bulk_create(
                    RouteStop(route=route, stop=stop, position=position)
                    for position, stop in enumerate(stops, start=1)
                )

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(lines)} lines."))
