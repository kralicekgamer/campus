import test from "node:test";
import assert from "node:assert/strict";
import { boardingIndex, estimate } from "./tripProgress.js";

const stops = [
  ["23:50", "23:50", 0, 1],
  ["00:00", "00:02", 1, 2],
  ["00:12", "00:12", 1, 1],
].map(([arrival_time, departure_time, day, id]) => ({
  arrival_time,
  departure_time,
  arrival_day_offset: day,
  departure_day_offset: day,
  stop: { id },
}));

test("Odhad respektuje půlnoc, čekání a konec jízdy", () => {
  assert.equal(estimate(stops, 1430 - 1), null);
  assert.deepEqual(estimate(stops, 1435), { index: 0, fraction: 0.5 });
  assert.deepEqual(estimate(stops, 1), { index: 1, fraction: 0 });
  assert.deepEqual(estimate(stops, 7), { index: 1, fraction: 0.5 });
  assert.equal(estimate(stops, 13), null);
});
test("Čas odjezdu odliší dvě návštěvy stejné zastávky", () => {
  assert.equal(boardingIndex(stops, new URLSearchParams("zastavka=1&odjezd=00:12")), 2);
  assert.equal(boardingIndex(stops, new URLSearchParams()), -1);
});

test("Autobus zůstává uprostřed zastávky po celou minutu odjezdu", () => {
  assert.deepEqual(estimate(stops, 1430.9), { index: 0, fraction: 0 });
  assert.deepEqual(estimate(stops, 2.9), { index: 1, fraction: 0 });
  assert.ok(estimate(stops, 3.1).fraction > 0);
});

test("Neplatný čas nesmí vybrat jiný výskyt stejné zastávky", () => {
  assert.equal(boardingIndex(stops, new URLSearchParams("zastavka=1&odjezd=00:04")), -1);
  assert.equal(boardingIndex(stops, new URLSearchParams("zastavka=2")), 1);
});

test("Spoj nestojí na konečné celý den po dojetí", () => {
  assert.deepEqual(estimate(stops, 12.5), { index: 2, fraction: 0 });
  assert.equal(estimate(stops, 600), null);
  assert.equal(estimate(stops, 1429.99), null);
});
