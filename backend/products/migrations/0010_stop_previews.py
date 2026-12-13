from django.db import migrations
from django.db.models import Q


STOP_PREVIEWS = (
    (16, "West Gate", "westGate.jpg"),
    (17, "Cache Park", "cachePark.jpg"),
    (18, "Buffer Square", "bufferSquare.jpg"),
    (19, "Neon Plaza", "neonPlaza.jpg"),
    (20, "Cloud Labs", "cloudLabs.jpg"),
    (21, "Nova Gate", "novaGate.jpg"),
)


def add_stop_previews(apps, schema_editor):
    Stop = apps.get_model("products", "Stop")
    stops = Stop.objects.using(schema_editor.connection.alias)
    for pk, name, filename in STOP_PREVIEWS:
        stops.filter(Q(image_url__isnull=True) | Q(image_url=""), pk=pk, name=name).update(
            image_url=f"/images/stops/{filename}",
        )


class Migration(migrations.Migration):
    dependencies = [("products", "0009_west_gate")]
    operations = [migrations.RunPython(add_stop_previews, migrations.RunPython.noop)]
