// Nepravidelná síť městských ulic vyrůstá kolem tras MHD.
// Výstup: node src/map/data/generate.mjs [seed] [soubor].
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SEED, PREVIEW_SEEDS } from "./seeds.js";

const SIZE = 64;
const SEED = Number(process.argv[2] ?? DEFAULT_SEED);
if (!Number.isInteger(SEED) || SEED < 0 || SEED > 0xffffffff)
  throw new Error("Seed musí být celé číslo od 0 do 4294967295.");
const ROAD_WIDTH = 0.4;
const SIDEWALK = 0.15; // mezera mezi krajem ulice a domem
const STOP_SCALE = 0.25; // mapa = CSV × 0,25 + posun na střed; všechny zastávky se vejdou do výchozího pohledu
const SUBURB = 20; // bloky dál od středu zastávek = vilová čtvrť

let seed = SEED;
function rand() {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + rand() * (b - a);
const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 10000) / 10000;

const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const len = (p) => Math.hypot(p[0], p[1]);
const dist = (p, q) => len(sub(p, q));
const samePoint = (p, q) => dist(p, q) < 1e-8;

function pointSegmentDistance(p, a, b) {
  const ab = sub(b, a);
  const lengthSquared = dot(ab, ab);
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / lengthSquared));
  return dist(p, add(a, mul(ab, t)));
}
const segmentsCross = (a, b, c, d) => {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const segmentDistance = (a, b, c, d) =>
  segmentsCross(a, b, c, d)
    ? 0
    : Math.min(
        pointSegmentDistance(a, c, d),
        pointSegmentDistance(b, c, d),
        pointSegmentDistance(c, a, b),
        pointSegmentDistance(d, a, b),
      );

// --- pevné souřadnice zastávek ze zadání ---
function loadNetwork() {
  const data = new URL("../../../../backend/products/data/", import.meta.url);
  if (!existsSync(data)) {
    // Samostatný frontend má v map.json celou síť. Geometrii ulic vygenerujeme znovu.
    const { stops, lines } = JSON.parse(readFileSync(new URL("./map.json", import.meta.url), "utf8"));
    const names = new Map(stops.map((stop) => [stop.id, stop.name]));
    return {
      stops,
      lineCatalog: lines.map((line) => ({
        ...line,
        stops: line.stops.map((id) => names.get(id)),
      })),
    };
  }
  const read = (file) => readFileSync(new URL(file, data), "utf8");
  const stops = ["stops.csv", "extra_stops.csv"].flatMap((file) => {
    const [header, ...rows] = read(file).trim().split(/\r?\n/);
    const keys = header.split(",");
    return rows.map((row) => Object.fromEntries(row.split(",").map((v, i) => [keys[i], v])));
  });
  return { stops, lineCatalog: JSON.parse(read("lines.json")).lines };
}
const { stops, lineCatalog } = loadNetwork();
for (const stop of stops) {
  const served = lineCatalog.filter((line) => line.stops.includes(stop.name));
  stop.lines = served.map((line) => line.number).join(";");
  stop.is_transfer = String(served.length > 1);
}
const xs = stops.map((s) => +s.x);
const ys = stops.map((s) => +s.y);
const stopTransform = {
  scale: STOP_SCALE,
  offset: {
    x: r2(SIZE / 2 - ((Math.min(...xs) + Math.max(...xs)) / 2) * STOP_SCALE),
    y: r2(SIZE / 2 - ((Math.min(...ys) + Math.max(...ys)) / 2) * STOP_SCALE),
  },
};
const stopPos = (s) => [
  r4(+s.x * STOP_SCALE + stopTransform.offset.x),
  r4(+s.y * STOP_SCALE + stopTransform.offset.y),
];

// Hlavní síť: dvě nezávisle natočené rodiny ulic s proměnlivými rozestupy a mírným zakřivením.
// Její úhly, vedení ani křižovatky nepoužívají souřadnice zastávek.
function interpolate(points, t) {
  let k = 1;
  while (k < points.length - 1 && t > points[k][0]) k++;
  const [t0, v0] = points[k - 1];
  const [t1, v1] = points[k];
  const [tp, vp] = points[Math.max(0, k - 2)];
  const [tn, vn] = points[Math.min(points.length - 1, k + 1)];
  const span = t1 - t0;
  const u = (t - t0) / span;
  const m0 = (v1 - vp) / (t1 - tp);
  const m1 = (vn - v0) / (tn - t0);
  const u2 = u * u,
    u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * v0 +
    (u3 - 2 * u2 + u) * span * m0 +
    (-2 * u3 + 3 * u2) * v1 +
    (u3 - u2) * span * m1
  );
}
const angleH = (between(10, 25) * Math.PI) / 180;
const angleV = (between(126, 145) * Math.PI) / 180;
function makeCurve(axis, d, angle) {
  const roadAngle = angle + (between(-1.5, 1.5) * Math.PI) / 180;
  const slope = axis === "h" ? Math.tan(roadAngle) : Math.cos(roadAngle) / Math.sin(roadAngle);
  const points = [];
  for (let u = -64; u <= 128; u += 8) {
    const base = 32 + slope * (u - 32) + d;
    points.push([u, base + between(-1.05, 1.05)]);
  }
  return (u) => interpolate(points, u);
}
function makeFamily(axis, angle) {
  const offsets = [0];
  for (let d = 3.1; d < 72; d += between(2.8, 4.5)) offsets.push(-d, d);
  return offsets.sort((a, b) => a - b).map((d) => ({ d, at: makeCurve(axis, d, angle) }));
}
const H = makeFamily("h", angleH); // u=x → y
const V = makeFamily("v", angleV); // u=y → x
function cross(v, h) {
  let x = SIZE / 2;
  let y = SIZE / 2;
  for (let k = 0; k < 36; k++) {
    y = h.at(x);
    x = v.at(y);
  }
  return [x, y];
}
const grid = V.map((v) => H.map((h) => cross(v, h)));

// --- ořez na čtverec mapy ---
// Sutherland–Hodgman pro jednu polorovinu: ponechá body, kde n·p ≥ c.
function clipHalf(poly, n, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dp = dot(n, p) - c;
    const dq = dot(n, q) - c;
    if (dp >= 0) out.push(p);
    if (dp * dq < 0) out.push(add(p, mul(sub(q, p), dp / (dp - dq))));
  }
  return out;
}
const SQUARE = [
  [[1, 0], 0],
  [[-1, 0], -SIZE],
  [[0, 1], 0],
  [[0, -1], -SIZE],
];
const clipSquare = (poly) => SQUARE.reduce((p, [n, c]) => (p.length ? clipHalf(p, n, c) : p), poly);
const area = (poly) =>
  Math.abs(
    poly.reduce(
      (s, p, i) => s + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1],
      0,
    ),
  ) / 2;

// Lomená čára oříznutá na čtverec (Liang–Barsky po úsecích); může se rozpadnout na víc kusů.
function clipPolyline(points) {
  const pieces = [];
  let cur = [];
  for (let k = 0; k < points.length - 1; k++) {
    const p = points[k];
    const d = sub(points[k + 1], p);
    let t0 = 0;
    let t1 = 1;
    for (const [n, c] of SQUARE) {
      const den = dot(n, d);
      const num = c - dot(n, p);
      if (den === 0) {
        if (num > 0) t0 = 2;
      } else if (den > 0) t0 = Math.max(t0, num / den);
      else t1 = Math.min(t1, num / den);
    }
    if (t0 >= t1) {
      if (cur.length > 1) pieces.push(cur);
      cur = [];
      continue;
    }
    const a = add(p, mul(d, t0));
    const b = add(p, mul(d, t1));
    if (!cur.length) cur.push(a);
    cur.push(b);
    if (t1 < 1) {
      pieces.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces;
}

// --- uliční růst podle směrového pole a prioritní fronty ---
// Úhly se interpolují jako tensor (dvojitý úhel), takže směr zůstává spojitý i při otočení o 180°.
const baseAngle = between(0, Math.PI);
const FIELD_CELLS = 6;
const fieldAngles = Array.from({ length: FIELD_CELLS + 1 }, () =>
  Array.from({ length: FIELD_CELLS + 1 }, () => baseAngle + between(-0.7, 0.7)),
);
const fieldCenters = Array.from({ length: 3 }, () => ({
  p: [between(9, SIZE - 9), between(9, SIZE - 9)],
  radius: between(16, 29),
  tangent: rand() < 0.5,
}));
const tensorVector = (angle, weight) => [Math.cos(2 * angle) * weight, Math.sin(2 * angle) * weight];
function directionAt(p, family) {
  const gx = Math.max(0, Math.min(FIELD_CELLS - 1e-6, (p[0] / SIZE) * FIELD_CELLS));
  const gy = Math.max(0, Math.min(FIELD_CELLS - 1e-6, (p[1] / SIZE) * FIELD_CELLS));
  const ix = Math.floor(gx),
    iy = Math.floor(gy),
    tx = gx - ix,
    ty = gy - iy;
  const angles = [
    [fieldAngles[iy][ix], (1 - tx) * (1 - ty)],
    [fieldAngles[iy][ix + 1], tx * (1 - ty)],
    [fieldAngles[iy + 1][ix], (1 - tx) * ty],
    [fieldAngles[iy + 1][ix + 1], tx * ty],
  ];
  let vx = Math.cos(2 * baseAngle) * 0.45;
  let vy = Math.sin(2 * baseAngle) * 0.45;
  for (const [angle, weight] of angles) {
    const [x, y] = tensorVector(angle, weight * 0.55);
    vx += x;
    vy += y;
  }
  for (const center of fieldCenters) {
    const delta = sub(p, center.p);
    const radius = len(delta);
    const influence = 0.28 * Math.exp(-(radius * radius) / (2 * center.radius * center.radius));
    if (radius > 1e-4) {
      const radialAngle = Math.atan2(delta[1], delta[0]) + (center.tangent ? Math.PI / 2 : 0);
      const [x, y] = tensorVector(radialAngle, influence);
      vx += x;
      vy += y;
    }
  }
  const angle = Math.atan2(vy, vx) / 2 + (family * Math.PI) / 2;
  return [Math.cos(angle), Math.sin(angle)];
}
function densityAt(p) {
  return Math.max(
    ...fieldCenters.map(({ p: c, radius }) =>
      Math.exp(-((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2) / (2 * radius * radius)),
    ),
  );
}

const removeDuplicatePoints = (points) => points.filter((p, i) => i === 0 || !samePoint(p, points[i - 1]));
const clampToMap = (value) => Math.max(0, Math.min(SIZE, value));
const pushRoad = (points) => {
  for (const piece of clipPolyline(points)) {
    const clean = removeDuplicatePoints(
      piece.map((p, i) => {
        const end = i === 0 || i === piece.length - 1;
        return p.map((value) => clampToMap(end ? value : r2(value)));
      }),
    );
    if (clean.length > 1) roads.push({ type: "street", points: clean });
  }
};
function smoothPolyline(points, steps = 8) {
  if (points.length < 3) return points;
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)],
      p1 = points[i];
    const p2 = points[i + 1],
      p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        [0, 1].map(
          (axis) =>
            0.5 *
            (2 * p1[axis] +
              (-p0[axis] + p2[axis]) * t +
              (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 +
              (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3),
        ),
      );
    }
  }
  out.push(points.at(-1));
  return out;
}
const pointOnSegment = (p, a, b) => {
  const ab = sub(b, a),
    denominator = dot(ab, ab);
  const t = denominator < 1e-9 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / denominator));
  return add(a, mul(ab, t));
};
function intersection(a, b, c, d) {
  const r = sub(b, a),
    s = sub(d, c);
  const denominator = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(denominator) < 1e-8) return null;
  const ca = sub(c, a);
  const t = (ca[0] * s[1] - ca[1] * s[0]) / denominator;
  const u = (ca[0] * r[1] - ca[1] * r[0]) / denominator;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? add(a, mul(r, t)) : null;
}
const polylineSegments = (points) => points.slice(1).map((b, i) => [points[i], b]);

// Trasy začínají přímými úseky v pořadí zastávek z katalogu. Každý přijatý
// oblouk se kontroluje proti celé síti včetně úseků, které se budou tvarovat později.
const stopsByName = new Map(stops.map((stop) => [stop.name, stop]));
const lineSections = lineCatalog.map((line) => {
  const lineStops = line.stops.map((name) => {
    const stop = stopsByName.get(name);
    if (!stop) throw new Error(`Linka ${line.number}: neznámá zastávka ${name}.`);
    return stop;
  });
  const { number, name, type, color } = line;
  return {
    number,
    name,
    type,
    color,
    stops: lineStops.map((stop) => +stop.id),
    sections: lineStops.slice(1).map((to, i) => {
      const from = lineStops[i];
      return { from, to, line: number, points: [stopPos(from), stopPos(to)] };
    }),
  };
});
const transitSections = lineSections.flatMap((line) => line.sections);

function conflictsWithTransit(section, points) {
  const segments = polylineSegments(points);
  return transitSections.some((other) => {
    if (other === section) return false;
    const sharedStops = [section.from, section.to]
      .filter(
        (stop) =>
          (stop === other.from || stop === other.to) &&
          (section.line === other.line || stop.is_transfer === "true"),
      )
      .map(stopPos);
    return polylineSegments(other.points).some(([c, d]) =>
      segments.some(([a, b]) => {
        if (segmentsCross(a, b, c, d)) return true;
        if ((samePoint(a, c) && samePoint(b, d)) || (samePoint(a, d) && samePoint(b, c))) return true;
        // U kolineárních úseků odhalí překryv koncový bod uvnitř druhého úseku.
        return [
          [a, c, d],
          [b, c, d],
          [c, a, b],
          [d, a, b],
        ].some(([p, start, end]) => {
          if ((samePoint(p, start) || samePoint(p, end)) && sharedStops.some((stop) => samePoint(p, stop)))
            return false;
          return pointSegmentDistance(p, start, end) < 1e-8;
        });
      }),
    );
  });
}

for (const section of transitSections) {
  const [a, b] = section.points;
  if (samePoint(a, b) || conflictsWithTransit(section, section.points)) {
    throw new Error(
      `Kolize v základní trase linky ${section.line} mezi ${section.from.name} a ${section.to.name}.`,
    );
  }
}
function bendSection(section) {
  const [a, b] = section.points;
  const delta = sub(b, a);
  const length = len(delta);
  const normal = [-delta[1] / length, delta[0] / length];
  const steps = Math.max(4, Math.ceil(length / 0.8));
  const amplitude = between(0.25, 1) * Math.min(0.45, length * 0.12) * (rand() < 0.5 ? -1 : 1);
  for (const scale of [1, 0.5, 0.25, 0.125]) {
    const points = [a];
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const offset = amplitude * scale * Math.sin(Math.PI * t) ** 2;
      points.push(add(add(a, mul(delta, t)), mul(normal, offset)).map(r4));
    }
    points.push(b);
    if (
      points.every(([x, y]) => x >= 0 && x <= SIZE && y >= 0 && y <= SIZE) &&
      !conflictsWithTransit(section, points)
    ) {
      section.points = points;
      break;
    }
  }
}

// Mezi oblouky necháme jeden až dva přímé úseky.
for (const { sections } of lineSections) {
  for (let i = rand() < 0.5 ? 1 : 2; i < sections.length; i += rand() < 0.5 ? 2 : 3) {
    bendSection(sections[i]);
  }
}

const lines = lineSections.map(({ sections, ...line }) => ({
  ...line,
  points: sections.flatMap(({ points }, i) => (i === 0 ? points : points.slice(1))),
}));
const roads = lines.map(({ points }) => ({ type: "street", points }));
const transitRoadCount = roads.length;
const transitSegments = roads.flatMap(({ points }) => polylineSegments(points));

// Min-heap: menší priorita znamená dřívější růst; každá přijatá trasa přidá kolmou větev.
const queue = [];
function enqueue(item) {
  queue.push(item);
  let i = queue.length - 1;
  while (i > 0) {
    const parent = Math.floor((i - 1) / 2);
    if (queue[parent].priority <= item.priority) break;
    queue[i] = queue[parent];
    i = parent;
  }
  queue[i] = item;
}
function dequeue() {
  if (!queue.length) return null;
  const first = queue[0],
    last = queue.pop();
  if (queue.length) {
    let i = 0;
    while (true) {
      const left = i * 2 + 1,
        right = left + 1;
      if (left >= queue.length) break;
      const child = right < queue.length && queue[right].priority < queue[left].priority ? right : left;
      if (queue[child].priority >= last.priority) break;
      queue[i] = queue[child];
      i = child;
    }
    queue[i] = last;
  }
  return first;
}
function rk4Step(p, previous, family, step) {
  const aligned = (at, ref) => {
    let d = directionAt(at, family);
    if (dot(d, ref) < 0) d = mul(d, -1);
    return d;
  };
  const k1 = aligned(p, previous);
  const k2 = aligned(add(p, mul(k1, step / 2)), k1);
  const k3 = aligned(add(p, mul(k2, step / 2)), k2);
  const k4 = aligned(add(p, mul(k3, step)), k3);
  const average = add(add(k1, mul(add(k2, k3), 2)), k4);
  const direction = len(average) < 1e-8 ? k1 : mul(average, 1 / 6);
  return { point: add(p, mul(direction, step)), direction: mul(direction, 1 / len(direction)) };
}
function traceDirection(start, family, initialDirection, existing, step = 1.35) {
  const points = [start];
  let p = start,
    previous = initialDirection;
  for (let i = 0; i < 96; i++) {
    const { point: next, direction } = rk4Step(p, previous, family, step);
    const inside = next[0] >= 0 && next[0] <= SIZE && next[1] >= 0 && next[1] <= SIZE;
    if (!inside) {
      const clipped = clipPolyline([p, next])[0];
      if (clipped?.length > 1) points.push(clipped.at(-1));
      break;
    }
    let connect = null;
    for (const [a, b] of i > 2 ? existing : transitSegments) {
      const crossing = intersection(p, next, a, b);
      if (crossing && (!connect || dist(p, crossing) < dist(p, connect))) connect = crossing;
    }
    if (!connect && i > 2) {
      let nearest = 0.62;
      for (const [a, b] of existing) {
        const near = pointOnSegment(next, a, b);
        const distance = dist(next, near);
        if (distance < nearest) {
          connect = near;
          nearest = distance;
        }
      }
      if (!connect && points.length > 8) {
        for (let k = 0; k < points.length - 5; k++) {
          if (segmentDistance(p, next, points[k], points[k + 1]) < 0.75) {
            connect = points[k + 1];
            break;
          }
        }
      }
    }
    if (connect) {
      if (!samePoint(p, connect)) points.push(connect);
      break;
    }
    points.push(next);
    p = next;
    previous = direction;
  }
  return points;
}

function enqueueBranches(path, depth, roadFamily) {
  let travelled = 0,
    nextBranch = between(6, 9);
  for (const [a, b] of polylineSegments(path)) {
    travelled += dist(a, b);
    if (travelled < nextBranch) continue;
    const center = mul(add(a, b), 0.5);
    const tangent = sub(b, a);
    const family =
      roadFamily === undefined
        ? Number(
            Math.abs(dot(tangent, directionAt(center, 1))) < Math.abs(dot(tangent, directionAt(center, 0))),
          )
        : 1 - roadFamily;
    const across = directionAt(center, family);
    const side = rand() < 0.5 ? -1 : 1;
    const branch = add(center, mul(across, side * between(2.5, 4.2)));
    if (branch[0] > 1 && branch[0] < SIZE - 1 && branch[1] > 1 && branch[1] < SIZE - 1) {
      enqueue({
        p: branch,
        family,
        priority: 1 - densityAt(branch) + depth * 0.025 + between(0, 0.16),
        depth: depth + 1,
      });
    }
    nextBranch += between(6, 9);
  }
}

for (const line of lines) enqueueBranches(line.points, 0);
for (let i = 0; i < 10; i++) {
  const p = [between(5, SIZE - 5), between(5, SIZE - 5)];
  enqueue({ p, family: rand() < 0.5 ? 0 : 1, priority: 1 - densityAt(p) + between(0, 0.12), depth: 0 });
}
let processed = 0,
  accepted = 0;
while (queue.length && processed < 220 && accepted < 80) {
  const candidate = dequeue();
  processed++;
  if (
    roads.some((road) =>
      road.points.slice(1).some((b, i) => pointSegmentDistance(candidate.p, road.points[i], b) < 2.8),
    )
  )
    continue;
  const axis = directionAt(candidate.p, candidate.family);
  const existing = roads.flatMap(({ points }) => polylineSegments(points));
  const backward = traceDirection(candidate.p, candidate.family, mul(axis, -1), existing).reverse();
  const forward = traceDirection(candidate.p, candidate.family, axis, existing);
  const path = [...backward.slice(0, -1), ...forward];
  const length = path.slice(1).reduce((sum, p, i) => sum + dist(p, path[i]), 0);
  if (length < 7) continue;
  pushRoad(path);
  accepted++;
  enqueueBranches(path, candidate.depth, candidate.family);
}

// Vnitřní konce ulic se napojí na nejbližší jinou ulici. Konce na okraji mapy
// jsou jen oříznuté pokračování mimo záběr, ne náhodně ukončené silnice.
function nearestOtherRoadPoint(point, excludedRoad) {
  let best = null;
  for (const road of roads) {
    if (road === excludedRoad) continue;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i],
        b = road.points[i + 1];
      const candidate = pointOnSegment(point, a, b);
      const distance = dist(point, candidate);
      if (!best || distance < best.distance) best = { point: candidate, distance };
    }
  }
  return best;
}
function isMapEdge([x, y]) {
  return x <= 0.01 || x >= SIZE - 0.01 || y <= 0.01 || y >= SIZE - 0.01;
}
function joinOpenEnd(road, atStart) {
  const end = atStart ? road.points[0] : road.points.at(-1);
  if (isMapEdge(end)) return;
  const connection = nearestOtherRoadPoint(end, road);
  if (!connection || samePoint(end, connection.point)) return;
  if (connection.distance < 0.03) {
    road.points[atStart ? 0 : road.points.length - 1] = connection.point;
    return;
  }

  const midpoint = mul(add(end, connection.point), 0.5);
  if (atStart) {
    const connector = smoothPolyline([connection.point, midpoint, end, road.points[1]], 6).map((p) =>
      p.map(clampToMap),
    );
    road.points = [...connector.slice(0, -1), ...road.points.slice(1)];
  } else {
    const connector = smoothPolyline([road.points.at(-2), end, midpoint, connection.point], 6).map((p) =>
      p.map(clampToMap),
    );
    road.points = [...road.points.slice(0, -2), ...connector.slice(1)];
  }
}
for (const road of roads.slice(transitRoadCount)) {
  joinOpenEnd(road, true);
  joinOpenEnd(road, false);
  road.points = removeDuplicatePoints(road.points);
}

// Za konečnou zastávkou pokračuje silnice ve směru příjezdu k první křižovatce nebo okraji mapy.
function continuationEnd(stop, adjacent) {
  const heading = sub(stop, adjacent);
  const outside = add(stop, mul(heading, (Math.SQRT2 * SIZE) / len(heading)));
  const edge = clipPolyline([stop, outside])[0].at(-1).map(clampToMap);
  let end = edge;
  for (const { points } of roads) {
    for (const [a, b] of polylineSegments(points)) {
      const crossing = intersection(stop, edge, a, b);
      if (crossing && !samePoint(stop, crossing) && dist(stop, crossing) < dist(stop, end)) end = crossing;
    }
  }
  return end;
}
for (const road of roads.slice(0, transitRoadCount)) {
  const { points } = road;
  const start = continuationEnd(points[0], points[1]);
  const end = continuationEnd(points.at(-1), points.at(-2));
  road.points = [start, ...points, end];
}

// Domy a parky se umisťují podél skutečných ulic. Každý pozemek přebírá místní
// směr ulice, odstup od jejího okraje a rozestupy kontroluje vůči celé síti.
function overlaps(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length], poly[i]);
      const n = [-e[1], e[0]];
      const [a, b] = [A.map((p) => dot(p, n)), B.map((p) => dot(p, n))];
      if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false;
    }
  }
  return true;
}
const roadLengths = roads.map((road) => {
  const cumulative = [0];
  for (let i = 1; i < road.points.length; i++)
    cumulative.push(cumulative[i - 1] + dist(road.points[i - 1], road.points[i]));
  return cumulative;
});
function sampleRoad(roadIndex, distance) {
  const road = roads[roadIndex].points;
  const cumulative = roadLengths[roadIndex];
  let i = 1;
  while (i < cumulative.length - 1 && cumulative[i] < distance) i++;
  const span = cumulative[i] - cumulative[i - 1];
  const t = span > 1e-8 ? (distance - cumulative[i - 1]) / span : 0;
  const tangent = mul(sub(road[i], road[i - 1]), 1 / Math.max(span, 1e-8));
  return { point: add(road[i - 1], mul(sub(road[i], road[i - 1]), t)), tangent };
}
// corners in clockwise order, with frontage parallel to the street
function streetLot(point, tangent, side, width, depth) {
  const normal = mul([-tangent[1], tangent[0]], side);
  const center = add(point, mul(normal, ROAD_WIDTH / 2 + SIDEWALK + depth / 2));
  const halfWidth = mul(tangent, width / 2);
  const halfDepth = mul(normal, depth / 2);
  return [
    add(sub(center, halfWidth), mul(halfDepth, -1)),
    add(add(center, halfWidth), mul(halfDepth, -1)),
    add(add(center, halfWidth), halfDepth),
    add(sub(center, halfWidth), halfDepth),
  ];
}
const insideMap = (poly) =>
  poly.every(([x, y]) => x >= 0.2 && x <= SIZE - 0.2 && y >= 0.2 && y <= SIZE - 0.2);
const clearOfRoads = (poly) =>
  roads.every((road) => {
    for (let k = 0; k < road.points.length - 1; k++) {
      for (let i = 0; i < poly.length; i++) {
        if (
          segmentDistance(poly[i], poly[(i + 1) % poly.length], road.points[k], road.points[k + 1]) <
          ROAD_WIDTH / 2 + 0.05
        )
          return false;
      }
    }
    return true;
  });
const parks = [];
const buildings = [];
const center = [SIZE / 2, SIZE / 2];

// Parky zabírají větší volné parcely u ulic a jejich hrany kopírují místní směr komunikace.
for (let roadIndex = 0; roadIndex < roads.length; roadIndex++) {
  const length = roadLengths[roadIndex].at(-1);
  const candidates = Math.min(8, Math.floor(length / 9));
  for (let candidate = 0; candidate < candidates; candidate++) {
    if (rand() > 0.78) continue;
    const distance = between(3.2, Math.max(3.21, length - 3.2));
    const { point, tangent } = sampleRoad(roadIndex, distance);
    const lot = streetLot(point, tangent, rand() < 0.5 ? -1 : 1, between(2.2, 4), between(1.5, 3.1));
    if (insideMap(lot) && clearOfRoads(lot) && !parks.some((park) => overlaps(park, lot))) parks.push(lot);
  }
}

function buildingSize(suburb) {
  const roll = rand();
  if (suburb) {
    if (roll < 0.38) return { width: between(0.65, 1.05), depth: between(0.55, 0.9), gap: between(2.5, 3.4) };
    if (roll < 0.86) return { width: between(1.15, 1.9), depth: between(0.8, 1.35), gap: between(1.5, 2.3) };
    return { width: between(2, 3.1), depth: between(1.1, 1.8), gap: between(1, 1.7) };
  }
  if (roll < 0.2) return { width: between(0.7, 1.1), depth: between(0.65, 1), gap: between(2.2, 3) };
  if (roll < 0.72) return { width: between(1.2, 2), depth: between(0.9, 1.5), gap: between(1.25, 2) };
  if (roll < 0.95) return { width: between(2.1, 3.35), depth: between(1.25, 2.1), gap: between(0.8, 1.5) };
  return { width: between(3.3, 4.6), depth: between(1.7, 2.7), gap: between(0.6, 1.2) };
}

// Domy různých měřítek tvoří řady podél obou stran ulic a orientují se podle jejich průběhu.
for (let roadIndex = 0; roadIndex < roads.length; roadIndex++) {
  const length = roadLengths[roadIndex].at(-1);
  let distance = 0.8;
  while (distance < length - 0.6) {
    const { point, tangent } = sampleRoad(roadIndex, distance);
    const suburb = dist(point, center) > SUBURB;
    const { width, depth, gap } = buildingSize(suburb);
    for (const side of [-1, 1]) {
      if (rand() < 0.4) continue;
      const lot = streetLot(point, tangent, side, width, depth);
      if (
        !insideMap(lot) ||
        !clearOfRoads(lot) ||
        parks.some((park) => overlaps(park, lot)) ||
        buildings.some((building) => overlaps(building, lot))
      )
        continue;
      buildings.push(lot);
    }
    distance += width + gap;
  }
}

// Zaokrouhlí na setiny a vyhodí body, které po zaokrouhlení splynou (i poslední s prvním).
const inSquare = (poly) =>
  clipSquare(poly)
    .map((p) => p.map(r2))
    .filter((p, i, a) => dist(p, a[(i + a.length - 1) % a.length]) > 1e-6);
// Kontrola překryvů až nad zaokrouhlenými domy (zaokrouhlení i rozříznuté bloky můžou vyrobit drobný překryv).
const outBuildings = [];
for (const b of buildings.map(inSquare)) {
  const clearOfRoads = roads.every((road) => {
    const minDistance = ROAD_WIDTH / 2 + 0.05;
    for (let k = 0; k < road.points.length - 1; k++) {
      for (let i = 0; i < b.length; i++) {
        if (segmentDistance(b[i], b[(i + 1) % b.length], road.points[k], road.points[k + 1]) < minDistance)
          return false;
      }
    }
    return true;
  });
  if (b.length >= 3 && area(b) > 0.05 && clearOfRoads && !outBuildings.some((o) => overlaps(o, b)))
    outBuildings.push(b);
}
const outParks = parks.map(inSquare).filter((p) => p.length >= 3 && area(p) > 0.05 && clearOfRoads(p));

// --- stromy: náhodné rozmístění v parcích ---
const trees = [];
const insideBy = (p, poly, m) => {
  const sign = Math.sign(
    area(poly) &&
      poly.reduce(
        (s, q, i) => s + q[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * q[1],
        0,
      ),
  );
  return poly.every((q, i) => {
    const e = sub(poly[(i + 1) % poly.length], q);
    return (sign * (e[0] * (p[1] - q[1]) - e[1] * (p[0] - q[0]))) / len(e) >= m;
  });
};
for (const park of outParks) {
  const bx = park.map((p) => p[0]);
  const by = park.map((p) => p[1]);
  for (let x = Math.min(...bx); x < Math.max(...bx); x += 0.7) {
    for (let y = Math.min(...by); y < Math.max(...by); y += 0.7) {
      const p = [x + between(-0.2, 0.2), y + between(-0.2, 0.2)];
      if (rand() < 0.65 && insideBy(p, park, 0.3)) trees.push([...p, between(0.22, 0.32)]);
    }
  }
}
// Výchozí pohled: všechny zastávky s okrajem (vpravo navíc na popisky).
const sp = stops.map(stopPos);
const minX = Math.min(...sp.map((p) => p[0])) - 2;
const minY = Math.min(...sp.map((p) => p[1])) - 2;
const home = {
  x: r2(minX),
  y: r2(minY),
  width: r2(Math.max(...sp.map((p) => p[0])) + 6 - minX),
  height: r2(Math.max(...sp.map((p) => p[1])) + 2 - minY),
};

const out = {
  _popis: `Vygenerováno skriptem generate.mjs (seed ${SEED}) – needitovat ručně. Uliční síť vyrůstá kolem tras MHD.`,
  seed: SEED,
  size: SIZE,
  stops: stops.map((s) => ({
    id: +s.id,
    name: s.name,
    x: +s.x,
    y: +s.y,
    lines: s.lines.split(";").filter(Boolean),
    is_transfer: s.is_transfer === "true",
    wheelchair_accessible: String(s.wheelchair_accessible) === "true",
    has_shelter: String(s.has_shelter) === "true",
    has_bench: String(s.has_bench) === "true",
    has_ticket_machine: String(s.has_ticket_machine) === "true",
    has_display: String(s.has_display) === "true",
  })),
  lines,
  stopTransform,
  home,
  trees: trees.map((t) => t.map(r2)),
  roads,
  parks: outParks.map((p) => ({ points: p.map((q) => q.map(r2)) })),
  buildings: outBuildings.map((b, i) => ({ id: `b${i + 1}`, points: b.map((p) => p.map(r2)) })),
};

// Jeden objekt na řádek: čitelné diffy, malý soubor.
const json = `{\n${Object.entries(out)
  .map(
    ([k, v]) =>
      `"${k}": ${Array.isArray(v) ? `[\n${v.map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n]` : JSON.stringify(v)}`,
  )
  .join(",\n")}\n}\n`;
const outputFile = process.argv[3]
  ? resolve(process.cwd(), process.argv[3])
  : fileURLToPath(new URL("./map.json", import.meta.url));
writeFileSync(outputFile, json);
console.log(
  `${outputFile}: seed ${SEED}, ${roads.length} ulic, ${out.buildings.length} budov, ${out.parks.length} parků, ${trees.length} stromů; ${stops.length} zastávek na trasách MHD; náhledy ${PREVIEW_SEEDS.join(", ")}`,
);
