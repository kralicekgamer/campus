from collections import defaultdict
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.db.models import Prefetch
from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .models import Line, Stop, StopTime, Trip

PRAGUE = ZoneInfo("Europe/Prague")


def trips():
    rows = StopTime.objects.select_related("route_stop__stop").order_by("route_stop__position")
    return Trip.objects.select_related("route__line", "vehicle").prefetch_related(
        Prefetch("times", queryset=rows, to_attr="schedule")
    )


def clock(field, value):
    day, minute = divmod(value, 1440)
    return {field + "_time": f"{minute // 60:02}:{minute % 60:02}", field + "_day_offset": day}


def times(row):
    return clock("arrival", row.arrival_time) | clock("departure", row.departure_time)


def station(request, row):
    stop = row.route_stop.stop
    return dict(
        id=stop.pk,
        name=stop.name,
        image_url=request.build_absolute_uri(stop.image_url) if stop.image_url else None,
    )


@require_GET
def timetable(request, pk, kind):
    if not pk.isascii() or not pk.isdigit() or len(pk) > 19 or not 0 < int(pk) < 2**63:
        return JsonResponse({"error": "Neplatné ID."}, status=400)
    pk = int(pk)
    model = {"lines": Line, "stops": Stop, "trips": Trip}[kind]
    if not model.objects.filter(pk=pk).exists():
        return JsonResponse({"error": "Záznam nenalezen."}, status=404)
    query = trips()
    if kind == "lines":
        query = query.filter(route__line_id=pk)
    elif kind == "stops":
        query = query.filter(times__route_stop__stop_id=pk).distinct()
    else:
        query = query.filter(pk=pk)
    result = []
    for trip in query:
        rows = trip.schedule
        if not rows:
            continue
        line = trip.route.line
        common = dict(
            line=dict(
                id=line.pk, number=line.number, name=line.name, type=line.type, color=line.color
            ),
            direction=trip.route.direction,
            destination=station(request, rows[-1]),
        )
        if kind == "stops":
            result.extend(
                dict(trip_id=trip.pk, **common, **times(row))
                for row in rows[:-1]
                if row.route_stop.stop_id == pk
            )
            continue
        summary = dict(
            id=trip.pk,
            route_id=trip.route_id,
            origin=station(request, rows[0]),
            **common,
            **clock("departure", rows[0].departure_time),
        )
        if kind == "trips":
            summary["stops"] = [
                dict(stop_order=r.route_stop.position, stop=station(request, r), **times(r))
                for r in rows
            ]
            return JsonResponse(summary)
        result.append(summary)
    result.sort(key=lambda t: (t["departure_day_offset"], t["departure_time"]))
    return JsonResponse(result, safe=False)


def active_at(now):
    midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
    minute = now.hour * 60 + now.minute + now.second / 60
    blocks = defaultdict(list)
    for trip in trips():
        if trip.schedule:
            blocks[trip.vehicle.code].append(trip)
    for code, block in blocks.items():
        block.sort(key=lambda t: t.schedule[0].departure_time)
        # Inspect the last departure, including yesterday's overnight trip.
        index = sum(t.schedule[0].departure_time <= minute for t in block) - 1
        trip = block[index]
        following = block[(index + 1) % len(block)]
        day = -1440 if index < 0 else 0
        next_day = day + (1440 if trip == block[-1] else 0)
        end = day + trip.schedule[-1].arrival_time
        start = next_day + following.schedule[0].departure_time
        if minute >= end and (
            start - end > 60
            or trip.schedule[-1].route_stop.stop_id != following.schedule[0].route_stop.stop_id
        ):
            continue

        def journey(t, offset):
            def stamp(value):
                return int((midnight + timedelta(minutes=value + offset)).timestamp() * 1000)

            return dict(
                id=t.pk,
                route_id=t.route_id,
                line_id=t.route.line_id,
                direction=t.route.direction,
                destination=t.schedule[-1].route_stop.stop.name,
                stops=[
                    dict(
                        id=r.route_stop.stop_id,
                        position=r.route_stop.position,
                        arrival=stamp(r.arrival_time),
                        departure=stamp(r.departure_time),
                    )
                    for r in t.schedule
                ],
            )

        state = "layover" if minute >= end else "moving"
        if any(day + r.arrival_time <= minute < day + r.departure_time for r in trip.schedule):
            state = "stopped"
        yield dict(
            code=code, state=state, current=journey(trip, day), next=journey(following, next_day)
        )


@require_GET
def active(request):
    now = datetime.now(PRAGUE)
    return JsonResponse(
        dict(server_time=int(now.timestamp() * 1000), vehicles=list(active_at(now)))
    )
