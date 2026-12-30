"""Network edits share a transaction with the parent stop or line."""

import logging
from collections import defaultdict

from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Line, Route, RouteStop, Stop


def replace_stops(route, ids):
    if list(route.route_stops.values_list("stop_id", flat=True)) == list(ids):
        return
    if route.trips.exists():
        logging.getLogger(__name__).warning("Změna trasy %s ruší její jízdní řád.", route.pk)
        route.trips.all().delete()
    route.route_stops.all().delete()
    RouteStop.objects.bulk_create(
        [RouteStop(route=route, stop_id=pk, position=i) for i, pk in enumerate(ids, 1)]
    )


def replace_routes(line, routes):
    ids = {pk for stops in routes.values() for pk in stops}
    if len(Stop.objects.select_for_update().in_bulk(ids)) != len(ids):
        raise ValidationError("Unknown stop ID.")
    line.routes.exclude(direction__in=list(routes)).delete()
    for direction, stops in routes.items():
        route, _ = Route.objects.get_or_create(line=line, direction=direction)
        replace_stops(route, stops)


def replace_placements(stop, placements):
    by_route = defaultdict(list)
    for entry in placements:
        by_route[entry["line_id"], entry["direction"]].append(entry["position"])
    existing = set(stop.routes.values_list("line_id", "direction"))
    for key in sorted(existing | by_route.keys()):
        line_id, direction = key
        if not Line.objects.select_for_update().filter(pk=line_id).exists():
            raise ValidationError("Unknown line ID.")
        route, _ = Route.objects.get_or_create(line_id=line_id, direction=direction)
        ids = list(
            route.route_stops.exclude(stop=stop)
            .order_by("position")
            .values_list("stop_id", flat=True)
        )
        positions = sorted(by_route[key])
        if len(set(positions)) != len(positions):
            raise ValidationError("Duplicate position on the same route.")
        for position in positions:
            if position > len(ids) + 1:
                raise ValidationError("Position exceeds route length.")
            ids.insert(position - 1, stop.pk)
        replace_stops(route, ids)


def refresh_transfers():
    from django.db.models import Count

    transfers = list(
        RouteStop.objects.values("stop_id")
        .annotate(total=Count("route__line_id", distinct=True))
        .filter(total__gt=1)
        .values_list("stop_id", flat=True)
    )
    Stop.objects.filter(is_transfer=True).exclude(pk__in=transfers).update(is_transfer=False)
    Stop.objects.filter(is_transfer=False, pk__in=transfers).update(is_transfer=True)


@transaction.atomic
def delete_stop(stop):
    replace_placements(stop, [])
    stop.delete()


@transaction.atomic
def delete_line(line):
    line.delete()
    refresh_transfers()
