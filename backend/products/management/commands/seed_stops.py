import csv
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from products.models import Stop

CSV_PATH = Path(__file__).resolve().parents[2] / "data" / "stops.csv"
BOOL_FIELDS = ["is_transfer", "wheelchair_accessible", "has_shelter", "has_bench", "has_ticket_machine", "has_display"]


def image_url_for(name):
    # Images live in frontend/public/images/stops, named camelCase after the stop ("Ada Exchange" -> adaExchange.jpg)
    words = name.split()
    return f"/images/stops/{words[0].lower()}{''.join(w.capitalize() for w in words[1:])}.jpg"


def parse_bool(value):
    value = value.strip().lower()
    if value not in ("true", "false"):
        raise ValueError(f"Invalid boolean value: {value!r}")
    return value == "true"


class Command(BaseCommand):
    help = "Create or update the default stops from products/data/stops.csv."

    @transaction.atomic
    def handle(self, *args, **options):
        with CSV_PATH.open(encoding="utf-8") as f:
            rows = list(csv.DictReader(f))

        for row in rows:
            defaults = {
                "name": row["name"].strip(),
                "image_url": row["image_url"].strip() or image_url_for(row["name"]),
                "x": float(row["x"]),
                "y": float(row["y"]),
                **{field: parse_bool(row[field]) for field in BOOL_FIELDS},
            }
            Stop.objects.update_or_create(id=int(row["id"]), defaults=defaults)

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(rows)} stops."))
