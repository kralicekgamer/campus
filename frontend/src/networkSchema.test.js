import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSchema, lineHref } from "./networkSchema.js";

function route(ids) {
  const stops = ids.map((id, i) => ({ id, name: String(id), position: i + 1 }));
  return { stops: stops.reverse() }; // API order must not affect layout
}

function line(id, ids, back = [...ids].reverse()) {
  return { id, number: String(id), routes: [route(ids), route(back)] };
}

const campus = [
  line("A", [1, 2, 3, 4, 5]),
  line("B", [6, 2, 16, 7, 8, 9, 10, 11]),
  line("C", [12, 13, 8, 14, 4, 15]),
  line("D", [8, 17, 18, 19, 20]),
];

test("the four lines share three hubs and a mirrored return is drawn only once", () => {
  const { stops, routes } = buildSchema(campus);
  assert.equal(stops.length, 20);
  assert.equal(routes.length, 4);
  assert.equal(stops.filter((s) => s.isTransfer).length, 3);
  assert.deepEqual(
    stops.find((s) => s.id === 8).lines.map((l) => l.id),
    ["B", "C", "D"],
  );
  assert.deepEqual(routes[1].stopNames, ["6", "2", "16", "7", "8", "9", "10", "11"]);
  for (const track of routes) {
    assert.equal(track.d.split("M").length - 1, track.stopNames.length - 1);
    assert.ok(!track.d.includes("NaN"));
  }
});

test("lines without coordinates get a fallback position", () => {
  const lines = [line(37, [321, 681])];
  const schema = buildSchema(lines);
  assert.equal(lineHref(lines[0]), "/linky/37");
  assert.equal(schema.stops.length, 2);
  assert.equal(buildSchema([{ id: 8, routes: [] }]).routes.length, 0);
  assert.equal(buildSchema([line(1, [55])]).stops.length, 1);
});

test("different return branches stay on the same line and loops keep repeated stops", () => {
  const branch = buildSchema([line(1, [3, 5, 6], [6, 9, 3])]);
  assert.equal(branch.routes.length, 1);
  assert.equal(branch.routes[0].d.split("M").length - 1, 4);
  assert.equal(branch.stops.length, 4);
  assert.ok(branch.stops.every((stop) => !stop.isTransfer));
  const loop = buildSchema([line(1, [3, 4, 3])]);
  assert.equal(loop.stops.length, 2);
  assert.deepEqual(loop.routes[0].stopNames, ["3", "4", "3"]);
});

test("opposite services on the same segment run in parallel", () => {
  const schema = buildSchema([line(1, [1, 2]), line(2, [2, 1])]);
  assert.equal(schema.stops.length, 2);
  assert.notEqual(schema.routes[0].d, schema.routes[1].d);
  assert.deepEqual(
    schema.routes.map((r) => r.stopNames),
    [
      ["1", "2"],
      ["2", "1"],
    ],
  );
});

for (const size of [5, 10, 20]) {
  test(`${size} lines preserve every transfer colour and keep labels separate`, () => {
    const lines = Array.from({ length: size }, (_, i) => line(i, [100 + i, 0, 200 + i]));
    const schema = buildSchema(lines);
    assert.equal(schema.routes.length, size);
    assert.equal(schema.stops.find((s) => s.id === 0).lines.length, size);
    for (const s of schema.stops) {
      assert.ok(s.x > schema.left && s.x < schema.left + schema.width);
      assert.ok(s.y > schema.top && s.y < schema.top + schema.height);
      for (const other of schema.stops) {
        if (other === s) continue;
        const a = s.label,
          b = other.label;
        assert.ok(Math.abs(a.x - b.x) >= a.w + b.w || Math.abs(a.y - b.y) >= a.h + b.h);
      }
    }
  });
}

test("long horizontal labels remain within the canvas", () => {
  const schema = buildSchema([line(1, ["Long station name ".repeat(10).trim(), "X".repeat(90)])]);
  for (const stop of schema.stops) {
    const { lines, x, y, w, h } = stop.label;
    assert.ok(lines.length > 1);
    assert.ok(lines.every((part) => part.length * 9 <= 176));
    assert.ok(x - w >= schema.left && x + w <= schema.left + schema.width);
    assert.ok(y - h >= schema.top && y + h <= schema.top + schema.height);
  }
});

test("a new line cannot move existing stations, even with coincident coordinates", () => {
  const data = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    x: (i * 13) % 98,
    y: (i * 17) % 110,
  }));
  data[16].x = data[7].x;
  data[16].y = data[7].y;
  const positions = (lines) => buildSchema(lines, data).stops.map(({ id, x, y }) => [id, x, y]);
  const old = positions(campus.slice(0, 3));
  const updated = positions(campus);
  assert.deepEqual(updated.slice(0, old.length), old);
  assert.notDeepEqual(updated[16].slice(1), updated[7].slice(1));
});
