// Zastávky: stops.csv v backendu se musí shodovat se zadáním a každá zastávka musí na mapě ležet na silnici.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLineRoutes } from "../roadRouting.js";
import { PREVIEW_SEEDS } from "./seeds.js";

// Přesná kopie stops.csv ze zadání Tour de App – souřadnice x, y se nesmí měnit.
const EXPECTED_CSV = `id,name,lines,is_transfer,transfer_lines,x,y,wheelchair_accessible,has_shelter,has_bench,has_ticket_machine,has_display,image_url
1,Turing Terminal,A,false,,20.15,25.85,true,true,true,false,true,
2,Ada Exchange,A;B,true,A;B,39.37,24.84,true,true,true,true,true,
3,Pixel Park,A,false,,57.21,26.66,true,false,true,false,true,
4,Byte Square,A;C,true,A;C,73.79,25.65,true,true,true,true,true,
5,Stack Garden,A,false,,92.9,30.53,false,true,true,false,false,
6,Hopper Hall,B,false,,30.44,6.01,true,true,false,true,true,
7,Compiler Court,B,false,,44.13,39.73,true,false,true,false,true,
8,Kernel Hub,B;C,true,B;C,50.67,56.59,true,true,true,true,true,
9,Syntax Square,B,false,,51.92,72.59,false,true,true,false,true,
10,Lambda Lane,B,false,,58.63,86.35,true,false,true,false,false,
11,Campus Gate,B,false,,65.03,106.23,true,true,true,true,true,
12,Edison East,C,false,,2.11,88.9,false,true,false,false,false,
13,Notebook Quay,C,false,,26.37,74.6,true,false,true,false,true,
14,Library Loop,C,false,,58.21,45.25,true,true,true,false,true,
15,Quantum Commons,C,false,,91.29,15.86,true,true,true,true,false,`;

const parse = (text) => {
  const [head, ...rows] = text.trim().split(/\r?\n/);
  const keys = head.split(",");
  return rows.map((row) => Object.fromEntries(row.split(",").map((v, i) => [keys[i], v])));
};

const csvText = readFileSync(new URL("../../../../backend/products/data/stops.csv", import.meta.url), "utf8");
const extra = readFileSync(
  new URL("../../../../backend/products/data/extra_stops.csv", import.meta.url),
  "utf8",
);
const stops = [...parse(csvText), ...parse(extra)];
const catalog = JSON.parse(
  readFileSync(new URL("../../../../backend/products/data/lines.json", import.meta.url), "utf8"),
).lines;
const map = JSON.parse(readFileSync(new URL("./map.json", import.meta.url), "utf8"));
const previewMaps = [
  map,
  ...PREVIEW_SEEDS.slice(1).map((seed) =>
    JSON.parse(readFileSync(new URL(`./map-seed-${seed}.json`, import.meta.url), "utf8")),
  ),
];

test("stops.csv v backendu se přesně shoduje se zadáním", () => {
  assert.equal(csvText.replace(/\r/g, "").trim(), EXPECTED_CSV);
  assert.equal(parse(csvText).length, 15);
  assert.equal(stops.length, 21);
});

test("mapa převádí souřadnice zastávek jen pevným přepočtem (měřítko 0,25 + posun)", () => {
  assert.equal(map.stopTransform.scale, 0.25);
  assert.equal(typeof map.stopTransform.offset.x, "number");
  assert.equal(typeof map.stopTransform.offset.y, "number");
});

test("každá zastávka leží na mapě uvnitř čtverce a přesně na bodě silnice", () => {
  const { scale, offset } = map.stopTransform;
  const roadPoints = map.roads.flatMap((r) => r.points);
  for (const s of stops) {
    const x = +s.x * scale + offset.x;
    const y = +s.y * scale + offset.y;
    assert.ok(x > 0 && x < map.size && y > 0 && y < map.size, `${s.name} je mimo mapu`);
    assert.ok(
      roadPoints.some(([rx, ry]) => Math.hypot(rx - x, ry - y) < 0.01),
      `${s.name} [${x.toFixed(2)}, ${y.toFixed(2)}] neleží na silnici`,
    );
  }
});

test("všechny tři generované seedy zachovají každou zastávku jako samostatný bod na ulici", () => {
  assert.deepEqual(
    previewMaps.map(({ seed }) => seed),
    PREVIEW_SEEDS,
  );
  for (const candidate of previewMaps) {
    const { scale, offset } = candidate.stopTransform;
    const points = stops.map((s) => [+s.x * scale + offset.x, +s.y * scale + offset.y]);
    for (const [stopIndex, [x, y]] of points.entries()) {
      assert.ok(
        candidate.roads.some(
          (r) => r.type === "street" && r.points.some(([rx, ry]) => Math.hypot(rx - x, ry - y) < 0.01),
        ),
        `${candidate.seed}: ${stops[stopIndex].name} neleží na místní ulici`,
      );
    }
  }
  assert.ok(previewMaps.every((candidate) => candidate.roads.every((road) => road.type === "street")));
  const streetNetworks = previewMaps.map((candidate) => JSON.stringify(candidate.roads));
  assert.equal(new Set(streetNetworks).size, previewMaps.length, "každý seed má vytvořit jinou síť");
});

const samePoint = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-8;
const segments = (points) => points.slice(1).map((b, i) => [points[i], b]);
const orientation = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const onSegment = (p, a, b) =>
  Math.abs(orientation(a, b, p)) < 1e-8 &&
  p.every((value, i) => value >= Math.min(a[i], b[i]) - 1e-8 && value <= Math.max(a[i], b[i]) + 1e-8);

function stopPoint(candidate, stop) {
  const { scale, offset } = candidate.stopTransform;
  return [+stop.x * scale + offset.x, +stop.y * scale + offset.y];
}

test("vygenerované trasy vedou přes přesné zastávky v pořadí katalogu po souvislé silnici", () => {
  const stopsByName = new Map(stops.map((stop) => [stop.name, stop]));
  for (const candidate of previewMaps) {
    assert.deepEqual(
      candidate.lines.map(({ number }) => number),
      catalog.map(({ number }) => number),
    );
    for (const [i, line] of candidate.lines.entries()) {
      const roadPoints = candidate.roads[i].points;
      const start = roadPoints.findIndex((point) => samePoint(point, line.points[0]));
      assert.deepEqual(roadPoints.slice(start, start + line.points.length), line.points);
      const lineStops = catalog[i].stops.map((name) => stopsByName.get(name));
      assert.deepEqual(
        line.stops,
        lineStops.map(({ id }) => +id),
      );
      const indexes = lineStops.map((stop) =>
        line.points.findIndex((p) => samePoint(p, stopPoint(candidate, stop))),
      );
      assert.equal(indexes[0], 0);
      assert.equal(indexes.at(-1), line.points.length - 1);
      assert.ok(
        indexes.slice(1).every((index, j) => index > indexes[j]),
        `seed ${candidate.seed}, linka ${line.number}`,
      );
      const bends = indexes.slice(1).map((end, j) => end - indexes[j] > 1);
      assert.ok(
        bends.some(Boolean) && bends.every((bent, j) => !bent || !bends[j - 1]),
        `seed ${candidate.seed}, linka ${line.number}: mezi oblouky musí být přímý úsek`,
      );
    }
    assert.ok(candidate.roads.every(({ points }) => segments(points).every(([a, b]) => !samePoint(a, b))));
  }
  assert.equal(
    new Set(previewMaps.map(({ lines }) => JSON.stringify(lines.map(({ points }) => points)))).size,
    previewMaps.length,
  );
});

test("silnice pokračuje za každou konečnou zastávkou k jiné ulici nebo okraji mapy", () => {
  for (const candidate of previewMaps) {
    for (const [i, line] of candidate.lines.entries()) {
      const road = candidate.roads[i];
      const cases = [
        [line.points[1], line.points[0], road.points.at(0)],
        [line.points.at(-2), line.points.at(-1), road.points.at(-1)],
      ];
      for (const [adjacent, stop, end] of cases) {
        const label = `seed ${candidate.seed}, linka ${line.number}, konečná ${stop}`;
        assert.ok(!samePoint(stop, end) && onSegment(stop, adjacent, end), label);
        const onMapEdge = end.some((coordinate) => coordinate === 0 || coordinate === candidate.size);
        assert.ok(
          onMapEdge ||
            candidate.roads.some(
              (other) => other !== road && segments(other.points).some(([a, b]) => onSegment(end, a, b)),
            ),
          label,
        );
      }
    }
  }
});

test("linky se dotýkají jen na přestupech a sdílené konečné", () => {
  for (const candidate of previewMaps) {
    const transfers = stops
      .map((stop) => ({
        ...stop,
        numbers: catalog.filter((line) => line.stops.includes(stop.name)).map((line) => line.number),
      }))
      .filter((stop) => stop.numbers.length > 1);
    for (const stop of transfers) {
      const point = stopPoint(candidate, stop);
      const branches = stop.numbers
        .flatMap((number) => {
          const { points } = candidate.lines.find((line) => line.number === number);
          const i = points.findIndex((p) => samePoint(p, point));
          if (stop.name === "West Gate") {
            assert.equal(i, number === "A" ? 0 : points.length - 1);
          } else {
            assert.ok(i > 0 && i < points.length - 1, stop.name);
          }
          return [points[i - 1], points[i + 1]]
            .filter(Boolean)
            .map(([x, y]) => ({ number, angle: Math.atan2(y - point[1], x - point[0]) }));
        })
        .sort((a, b) => a.angle - b.angle);
      assert.equal(branches.length, stop.name === "West Gate" ? 2 : stop.numbers.length * 2);
      for (const [i, branch] of branches.entries()) {
        assert.notEqual(branch.number, branches[(i + 1) % branches.length].number, stop.name);
      }
    }
    for (const [i, first] of candidate.lines.entries()) {
      for (const second of candidate.lines.slice(i + 1)) {
        const allowed = transfers
          .filter(({ numbers }) => {
            return numbers.includes(first.number) && numbers.includes(second.number);
          })
          .map((stop) => stopPoint(candidate, stop));
        for (const [a, b] of segments(first.points)) {
          for (const [c, d] of segments(second.points)) {
            const label = `seed ${candidate.seed}, linky ${first.number} a ${second.number}`;
            assert.ok(
              !(
                orientation(a, b, c) * orientation(a, b, d) < 0 &&
                orientation(c, d, a) * orientation(c, d, b) < 0
              ),
              label,
            );
            for (const [p, start, end] of [
              [a, c, d],
              [b, c, d],
              [c, a, b],
              [d, a, b],
            ]) {
              if (!onSegment(p, start, end)) continue;
              assert.ok(
                (samePoint(p, start) || samePoint(p, end)) && allowed.some((stop) => samePoint(p, stop)),
                label,
              );
            }
          }
        }
      }
    }
  }
});

test("vrstva linek kreslí hotové body a pro starší mapu použije cestu po silnici", () => {
  const stored = {
    number: "A",
    points: [
      [0, 0],
      [1.2345, 1],
      [2, 0],
    ],
  };
  const old = { number: "B", stops: [1, 2] };
  const roads = [
    {
      points: [
        [0, 0],
        [2, 0],
      ],
    },
  ];
  const mapStops = [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 2, y: 0 },
  ];
  const routes = buildLineRoutes({ lines: [stored, old], roads, stops: mapStops });
  assert.deepEqual(
    routes.map(({ path }) => path),
    ["M0,0 L1.2345,1 L2,0", "M0.000,0.000 L2.000,0.000"],
  );
});
