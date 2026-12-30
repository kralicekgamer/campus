"""Daily timetable profiles, built backwards from the destination."""

import re
from bisect import bisect_left
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, time, timedelta
from operator import attrgetter

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .models import Stop, Trip
from .timetable import clock, trips

DAY = 1440
TRANSFER = 5
PAGE = 5


@dataclass(frozen=True)
class Journey:
    departure: int  # normalized to the first calendar day
    arrival: int  # may extend into subsequent days
    trip: Trip
    start: int
    end: int
    onward: "Journey | None" = None


def next_journey(profile, ready):
    # Profiles are sorted by departure and strictly increasing arrival.
    day, minute = divmod(ready, DAY)
    index = bisect_left(profile, minute, key=attrgetter("departure"))
    if index == len(profile):
        index = 0
        day += 1
    return profile[index], day * DAY


def daily_profile(origin, destination):
    # A ride can start/end at any ordered pair of occurrences, including
    # boarding after midnight on a trip from the previous service day.
    incoming = defaultdict(list)
    for trip in trips().order_by("pk"):
        for i, start in enumerate(trip.schedule):
            source = start.route_stop.stop_id
            if source == destination:
                continue
            for j in range(i + 1, len(trip.schedule)):
                end = trip.schedule[j]
                target = end.route_stop.stop_id
                if target != source and end.arrival_time >= start.departure_time:
                    duration = end.arrival_time - start.departure_time
                    dep = start.departure_time % DAY
                    incoming[target].append((source, Journey(dep, dep + duration, trip, i, j)))
                if target == destination:
                    break

    # Each round adds one ride. Keep earlier rounds for the fewer-transfer
    # alternatives. A cycle cannot improve on waiting at the same stop.
    profiles = defaultdict(list)
    affected = {destination}
    results = []
    while affected:
        candidates = defaultdict(list)
        for target in sorted(affected):
            for source, ride in incoming[target]:
                if target == destination:
                    candidates[source].append(ride)
                else:
                    tail, offset = next_journey(profiles[target], ride.arrival + TRANSFER)
                    candidates[source].append(
                        Journey(
                            ride.departure,
                            offset + tail.arrival,
                            ride.trip,
                            ride.start,
                            ride.end,
                            tail,
                        )
                    )
        affected = set()
        for source, options in candidates.items():
            previous = profiles[source]
            # Include tomorrow's earliest arrival when pruning late departures.
            best = min(j.arrival for j in previous + options) + DAY
            improved = []
            for j in sorted(previous + options, key=lambda x: (-x.departure, x.arrival)):
                if j.arrival >= best:
                    continue
                best = j.arrival
                improved.append(j)
                if previous:
                    old, offset = next_journey(previous, j.departure)
                    if old.arrival + offset <= j.arrival:
                        continue
                affected.add(source)
                if source == origin:
                    results.append(j)
            profiles[source] = improved[::-1]
    return sorted(results, key=attrgetter("departure", "arrival"))


def serialize(journey, day, base):
    departure = day + journey.departure
    arrival = day + journey.arrival
    legs = []
    last_arrival = departure
    while journey:
        trip = journey.trip
        rows = trip.schedule[journey.start : journey.end + 1]
        ready = last_arrival + (TRANSFER if legs else 0)
        start = ready + (journey.departure - ready) % DAY
        offset = start - rows[0].departure_time
        line = trip.route.line
        legs.append(
            dict(
                trip_id=trip.pk,
                direction=trip.route.direction,
                destination=dict(
                    id=trip.schedule[-1].route_stop.stop_id,
                    name=trip.schedule[-1].route_stop.stop.name,
                ),
                service_date=(base + timedelta(days=offset // DAY)).isoformat(),
                wait=start - last_arrival,
                line=dict(id=line.pk, number=line.number, color=line.color),
                stops=[
                    dict(
                        id=r.route_stop.stop_id,
                        name=r.route_stop.stop.name,
                        stop_order=r.route_stop.position,
                        **clock("arrival", offset + r.arrival_time),
                        **clock("departure", offset + r.departure_time),
                    )
                    for r in rows
                ],
            )
        )
        last_arrival = offset + rows[-1].arrival_time
        journey = journey.onward
    return dict(
        legs=legs,
        duration=arrival - departure,
        **clock("departure", departure),
        **clock("arrival", arrival),
    )


@require_GET
def connections(request):
    params = request.GET
    try:
        origin, target = int(params["from"]), int(params["to"])
        base = date.fromisoformat(params["date"])
        when = time.fromisoformat(params["time"])
        cursor = int(params.get("cursor", 0))
        if (
            not 0 < min(origin, target)
            or max(origin, target) >= 2**63
            or origin == target
            or base.isoformat() != params["date"]
            or not re.fullmatch(r"[0-9]{2}:[0-9]{2}", params["time"])
            or abs(cursor) > 100000
        ):
            raise ValueError
    except (ValueError, KeyError):
        return JsonResponse({"error": "Zkontrolujte zastávky, datum a čas odjezdu."}, status=400)
    if Stop.objects.filter(pk__in=[origin, target]).count() != 2:
        return JsonResponse({"error": "Zastávka neexistuje."}, status=404)
    profile = daily_profile(origin, target)
    if not profile:
        return JsonResponse(dict(results=[], earlier=None, later=None))
    first = bisect_left(profile, when.hour * 60 + when.minute, key=attrgetter("departure")) + cursor
    results = []
    try:
        for index in range(first, first + PAGE):
            day, slot = divmod(index, len(profile))
            results.append(serialize(profile[slot], day * DAY, base))
    except OverflowError:
        return JsonResponse({"error": "Datum je mimo podporovaný rozsah."}, status=400)
    return JsonResponse(dict(results=results, earlier=cursor - PAGE, later=cursor + PAGE))
