"""Daily vehicle rotations. Times are minutes since local midnight."""

import json
from collections import defaultdict
from pathlib import Path

DATA = Path(__file__).parent / "data"
DURATION = dict(A=22, B=23, C=25, D=24)
# Anchors: source IDs or (departure, direction) for generated pull-outs.
BLOCKS = {
    "A1": [101001, 102001],
    "A2": [(378, 0)],
    "B1": [201001, 201002, 201003],
    "B2": [(382, 0), 202001, 202002, 202003],
    "C1": [301001, 301003, 301004, 301006, 301007],
    "C2": [(360, 0), 301002, 302001, 301005],
    "D1": [(0, 0)],
    "D2": [(360, 0)],
}


def read(name):
    return json.loads((DATA / (name + ".json")).read_text())[name]


def minutes(value):
    h, m = map(int, value.split(":"))
    return h * 60 + m


def sources():
    rows = defaultdict(list)
    for row in read("stop_times"):
        rows[row["trip_id"]].append(row)
    result = {}
    for trip in read("trips"):
        key = trip["id"]
        stops = sorted(rows[key], key=lambda s: s["stop_sequence"])
        times = [(minutes(s["arrival_time"]), minutes(s["departure_time"])) for s in stops]
        names = [s["stop_name"] for s in stops]
        if key == 101001:
            times.insert(0, (416, 416))
            names.insert(0, "West Gate")
        if key == 102001:
            times.append((1433, 1433))
            names.append("West Gate")
        result[key] = (times[0][1], trip["direction_id"], times, names, trip["source_trip_id"])
    return result


def bridge(start, end, first_duration, duration, parity):
    # Alternate terminals. Distribute spare minutes evenly, preferring 15-minute breaks.
    choices = []
    for n in range(1, 50):
        spare = end - start - first_duration - (n - 1) * duration
        if n % 2 == parity and spare >= n:
            choices.append((abs(spare / n - 15), n, spare))
    if not choices:
        raise ValueError(f"Nenavazující oběh {start}–{end}")
    _, count, spare = min(choices)
    for i in range(1, count):
        yield start + first_duration + (i - 1) * duration + spare * i // count


def rotation(code, source):
    duration = DURATION[code[0]]
    anchors = [(*source[k][:2], k) if isinstance(k, int) else (*k, None) for k in BLOCKS[code]]
    if code.endswith("1"):
        start, direction, key = anchors[0]
        anchors.append((start + 1440, direction, key))
    for i, (start, direction, key) in enumerate(anchors):
        if i and start >= 1440:
            break
        yield start, direction, key
        length = source[key][2][-1][0] - start if key else duration
        if i + 1 < len(anchors):
            end, target, _ = anchors[i + 1]
            for t in bridge(start, end, length, duration, direction ^ target):
                direction ^= 1
                yield t % 1440, direction, None
        elif code.endswith("2"):
            # Finish near 22:00, always parking at the next morning's starting terminal.
            # Match the night bus cadence instead of drifting into the same slot.
            intervals = {"A2": 37, "C2": 40, "D2": 40}
            if code in intervals:
                step = intervals[code]
                count = min(range(1, 50, 2), key=lambda n: abs(start + n * step + duration - 1320))
                for j in range(1, count + 1):
                    yield start + j * step, direction ^ (j % 2), None


def generated(line, direction, start, source):
    length = DURATION[line]
    if line == "D":
        # Minutes proportional to cumulative distances along the six sections of the campus route.
        offsets = [0, 4, 7, 11, 15, 20, 24]
        if direction:
            offsets = [length - x for x in reversed(offsets)]
        return [(start + x, start + x) for x in offsets]
    template = source[(1 + "ABC".index(line)) * 100000 + (direction + 1) * 1000 + 1][2]
    base = template[0][1]

    def scale(t):
        return start + round((t - base) * length / (template[-1][0] - base))

    return [(scale(a), scale(d)) for a, d in template]
