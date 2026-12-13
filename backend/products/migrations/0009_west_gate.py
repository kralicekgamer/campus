from django.db import migrations


def extend_network(apps, schema_editor):
    Stop = apps.get_model("products", "Stop")
    Line = apps.get_model("products", "Line")
    Route = apps.get_model("products", "Route")
    RouteStop = apps.get_model("products", "RouteStop")

    # Fresh installations are populated by initialize_network after migrations.
    # Leave existing custom routes and occupied stop IDs alone.
    green = Line.objects.filter(number="A").first()
    if not green or Line.objects.filter(number="D").exists():
        return
    additions = [
        (16, "West Gate", 2.11, 25.15),
        (17, "Cache Park", 11.8, 43.2),
        (18, "Buffer Square", 30.4, 52.3),
        (19, "Neon Plaza", 67.8, 62.7),
        (20, "Cloud Labs", 81.2, 68.9),
        (21, "Nova Gate", 92.9, 81.2),
    ]
    if Stop.objects.filter(pk__range=(16, 21)).exists():
        return
    if Stop.objects.filter(name__in=[row[1] for row in additions]).exists():
        return
    if not Stop.objects.filter(pk=8, name="Kernel Hub").exists():
        return
    routes = dict(Route.objects.filter(line=green).values_list("direction", "pk"))
    original = [1, 2, 3, 4, 5]
    for direction, ids in (("outbound", original), ("inbound", original[::-1])):
        current = RouteStop.objects.filter(route_id=routes.get(direction)).order_by("position")
        if list(current.values_list("stop_id", flat=True)) != ids:
            return

    for pk, name, x, y in additions:
        Stop.objects.create(
            pk=pk, name=name, x=x, y=y, is_transfer=pk == 16,
            wheelchair_accessible=True, has_shelter=True, has_bench=True,
            has_ticket_machine=pk in (16, 21), has_display=True,
        )
    purple = Line.objects.create(number="D", name="Purple Line", type="bus", color="#8A2BE2")
    for line, path in ((green, [16, *original]), (purple, [21, 20, 19, 8, 18, 17, 16])):
        for direction, ids in (("outbound", path), ("inbound", path[::-1])):
            route, _ = Route.objects.get_or_create(line=line, direction=direction)
            RouteStop.objects.filter(route=route).delete()
            RouteStop.objects.bulk_create([
                RouteStop(route=route, stop_id=pk, position=index)
                for index, pk in enumerate(ids, 1)
            ])


class Migration(migrations.Migration):
    dependencies = [("products", "0008_networkstate")]
    operations = [migrations.RunPython(extend_network, atomic=True)]
