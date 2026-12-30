import csv
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from products.models import Stop

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
CSV_PATH = DATA_DIR / "stops.csv"
# Our own extension (Wi-Fi, on-request stops); kept apart so the assignment's stops.csv stays untouched
FEATURES_PATH = DATA_DIR / "stop_features.csv"
FEATURE_FIELDS = ["has_wifi", "is_on_request"]
BOOL_FIELDS = [
    "is_transfer",
    "wheelchair_accessible",
    "has_shelter",
    "has_bench",
    "has_ticket_machine",
    "has_display",
]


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
        photographed = {row["name"] for row in rows}
        with (DATA_DIR / "extra_stops.csv").open(encoding="utf-8") as f:
            rows.extend(csv.DictReader(f))
        with FEATURES_PATH.open(encoding="utf-8") as f:
            features = {int(r["id"]): r for r in csv.DictReader(f)}

        for row in rows:
            defaults = {
                "name": row["name"].strip(),
                "image_url": row["image_url"].strip()
                or (image_url_for(row["name"]) if row["name"] in photographed else None),
                "x": float(row["x"]),
                "y": float(row["y"]),
                **{field: parse_bool(row[field]) for field in BOOL_FIELDS},
            }
            extra = features.get(int(row["id"]), {})
            defaults.update(
                {field: parse_bool(extra.get(field, "false")) for field in FEATURE_FIELDS}
            )
            Stop.objects.update_or_create(id=int(row["id"]), defaults=defaults)

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(rows)} stops."))
