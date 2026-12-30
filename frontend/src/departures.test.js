import test from "node:test";
import assert from "node:assert/strict";
import { departureWindow } from "./departures.js";

const row = (id, arrival, departure) => ({
  trip_id: id,
  arrival_time: arrival,
  departure_time: departure,
  arrival_day_offset: 0,
  departure_day_offset: 0,
});
const rows = Array.from({ length: 16 }, (_, i) => row(i, "07:" + (10 + i), "07:" + (10 + i)));

test("Stojící spoj zůstane vidět i za šesti dřívějšími odjezdy", () => {
  const { shown } = departureWindow([...rows, row(40, "07:09", "07:19")], 430, 0, 6);
  assert.deepEqual(
    shown.filter((t) => t.here).map((t) => t.trip_id),
    [0, 40],
  );
});

test("Předchozí a další rozšiřují tabuli bez ztráty aktuálních odjezdů", () => {
  const { shown } = departureWindow(rows, 432, 6, 12);
  assert.equal(shown.length, 18);
  assert.equal(shown[0].day, -1);
  assert.equal(shown[6].wait, 0);
  assert.equal(shown.at(-1).wait, 11);
});

test("Stání přes půlnoc a obrat na konečné", () => {
  const crossing = { ...row(1, "23:59", "00:02"), departure_day_offset: 1 };
  const { shown } = departureWindow([crossing, row(2, "00:15", "00:15")], 0, 0, 6, new Map([[2, "00:15"]]));
  assert.deepEqual(
    shown.map((t) => t.here),
    [true, true],
  );
});

test("Při obratu je v zastávce jen první výskyt na okružní trase", () => {
  const loop = [row(3, "08:00", "08:00"), row(3, "08:20", "08:20")];
  const waiting = new Map([[3, "08:00"]]);
  const { shown } = departureWindow(loop, 475, 0, 6, waiting);
  assert.deepEqual(
    shown.map((t) => t.here),
    [true, false],
  );
  const later = departureWindow(loop, 481, 0, 6, waiting);
  assert.ok(later.shown.every((t) => !t.here));
});

test("Prázdná tabule nemá další stránku", () => {
  assert.deepEqual(departureWindow([], 720, 6, 6), { shown: [], more: false });
});

test("Před půlnocí se odjezdy dalšího dne řadí až za dnešní", () => {
  const input = [row(3, "00:02", "00:02"), row(2, "23:59", "23:59"), row(1, "23:52", "23:52")];
  const { shown, more } = departureWindow(input, 1438, 1, 2);
  assert.deepEqual(
    shown.map((t) => [t.trip_id, t.day, t.wait]),
    [
      [1, 0, -6],
      [2, 0, 1],
      [3, 1, 4],
    ],
  );
  assert.equal(more, true);
  assert.equal(departureWindow(input, 1438, 1, 3).more, false);
});
