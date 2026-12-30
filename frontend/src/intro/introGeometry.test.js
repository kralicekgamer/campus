import assert from "node:assert/strict";
import test from "node:test";
import {
  LOOP_END,
  LOOP_START,
  RAYS,
  STOPS,
  distanceAtX,
  mixCamera,
  pointAt,
  routeSlice,
} from "./introGeometry.js";

test("každý paprsek znaku má na smyčce zastávku, seřazené podle jízdy", () => {
  assert.equal(STOPS.length, RAYS.length);
  STOPS.forEach((stop, i) => {
    assert.ok(stop.s > LOOP_START && stop.s < LOOP_END);
    if (i > 0) assert.ok(stop.s > STOPS[i - 1].s);
    const onRoute = pointAt(stop.s);
    assert.ok(Math.hypot(onRoute.x - stop.x, onRoute.y - stop.y) < 1e-6);
  });
});

test("vzdálenost na rovince odpovídá souřadnici x", () => {
  assert.ok(Math.abs(pointAt(distanceAtX(-34)).x + 34) < 1e-6);
});

test("kamera začíná a končí přesně v zadaných záběrech", () => {
  const a = { k: 28, x: 10, y: 20 };
  const b = { k: 4, x: -50, y: 80 };
  assert.deepEqual(mixCamera(a, b, 0), a);
  assert.deepEqual(mixCamera(a, b, 1), b);
  const same = mixCamera(a, { ...a, x: 30 }, 0.5);
  assert.equal(same.x, 20);
});

test("výřez trasy má správnou délku a prázdný úsek nic nekreslí", () => {
  const slice = routeSlice(LOOP_START, LOOP_END);
  let length = 0;
  for (let i = 1; i < slice.length; i += 1)
    length += Math.hypot(slice[i].x - slice[i - 1].x, slice[i].y - slice[i - 1].y);
  assert.ok(Math.abs(length - (LOOP_END - LOOP_START)) < 1e-6);
  assert.deepEqual(routeSlice(20, 10), []);
});
