import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSchema, labelPosition, lineHref, routeStops } from "./networkSchema.js";

const lineA = { id: 1, number: "A", name: "Green Line", color: "#01AC4B",
  routes: [{ id: 1, direction: "Pixel Park", stops: [
    { id: 3, name: "Pixel Park", position: 3 }, { id: 1, name: "Turing Terminal", position: 1 }, { id: 2, name: "Ada Exchange", position: 2 },
  ] }] };
const lineB = { id: 2, number: "B", name: "Yellow Line", color: "#FEC503",
  routes: [{ id: 3, direction: "Compiler Court", stops: [
    { id: 6, name: "Hopper Hall", position: 1 }, { id: 2, name: "Ada Exchange", position: 2 }, { id: 7, name: "Compiler Court", position: 3 },
  ] }] };

test("routeStops sorts by position and handles missing routes", () => {
  assert.deepEqual(routeStops(lineA).map((s) => s.id), [1, 2, 3]);
  assert.deepEqual(routeStops({ routes: [] }), []);
});

test("buildSchema draws each line in API stop order with its colour", () => {
  const { routes } = buildSchema([lineA, lineB]);
  assert.equal(routes.length, 2);
  assert.equal(routes[0].d, "M67,261 L428,103 L556,200");
  assert.equal(routes[0].line.color, "#01AC4B");
  assert.deepEqual(routes[1].stopNames, ["Hopper Hall", "Ada Exchange", "Compiler Court"]);
  assert.ok(routes[0].length > 0);
});

test("an is_transfer flag from the API wins over the route count", () => {
  const stops = [{ id: 2, is_transfer: true }, { id: 1, is_transfer: false }];
  const { stops: s } = buildSchema([lineA, lineB], stops);
  const ada = s.find((x) => x.id === 2);
  assert.equal(ada.isTransfer, true);
  assert.deepEqual(ada.lines.map((l) => l.number), ["A", "B"]);
  assert.equal(s.find((x) => x.id === 1).isTransfer, false);
});

test("a stop served by two lines counts as a transfer", () => {
  const { stops } = buildSchema([lineA, lineB], [{ id: 2, x: 1, y: 1 }]);
  assert.equal(stops.find((x) => x.id === 2).isTransfer, true);
  assert.equal(stops.find((x) => x.id === 3).isTransfer, false);
});

test("a stop with no schematic position uses its API coordinates", () => {
  const line = { id: 9, number: "X", color: "#000000", routes: [{ stops: [
    { id: 1, name: "Turing Terminal", position: 1 }, { id: 99, name: "New Stop", position: 2 },
  ] }] };
  const { stops } = buildSchema([line], [{ id: 99, x: 50, y: 50, is_transfer: false }]);
  const s = stops.find((x) => x.id === 99);
  assert.deepEqual([s.x, s.y], [500, 320]);
});

test("lineHref matches the line card link", () => {
  assert.equal(lineHref({ id: 3 }), "/linky/3");
});

test("labelPosition places labels by side", () => {
  assert.deepEqual(labelPosition({ x: 100, y: 100, side: "right", isTransfer: false }), [118, 106, "start"]);
});
