import { test } from "node:test";
import assert from "node:assert/strict";
import { orderedStops, pickRoute, routeStopIds, transferLines, transferStops } from "./lineRoutes.js";

test("zastávky trasy jsou seřazené podle position, ne podle pořadí v odpovědi", () => {
  const route = {
    stops: [
      { id: 3, name: "Pixel Park", position: 3 },
      { id: 1, name: "Turing Terminal", position: 1 },
      { id: 2, name: "Ada Exchange", position: 2 },
    ],
  };
  assert.deepEqual(orderedStops(route).map((s) => s.name), ["Turing Terminal", "Ada Exchange", "Pixel Park"]);
  assert.equal(route.stops[0].name, "Pixel Park", "původní pole se nemění");
});

test("trasa bez zastávek dá prázdný seznam", () => {
  assert.deepEqual(orderedStops({}), []);
  assert.deepEqual(orderedStops(undefined), []);
});

test("vybraný směr: z URL, jinak první; bez tras žádný", () => {
  const routes = [{ id: 1, direction: "Stack Garden" }, { id: 2, direction: "Turing Terminal" }];
  assert.equal(pickRoute(routes, "2").direction, "Turing Terminal");
  assert.equal(pickRoute(routes, null).direction, "Stack Garden");
  assert.equal(pickRoute(routes, "99").direction, "Stack Garden");
  assert.equal(pickRoute([], "1"), null);
});

test("routeStopIds lists each stop of all routes once", () => {
  const routes = [
    { stops: [{ id: 1 }, { id: 2 }] },
    { stops: [{ id: 2 }, { id: 1 }, { id: 5 }] },
  ];
  assert.deepEqual(routeStopIds(routes), [1, 2, 5]);
  assert.deepEqual(routeStopIds(undefined), []);
});

test("transferLines leaves out the current line and sorts by number", () => {
  const lines = [
    { id: 3, number: "C" }, { id: 1, number: "A" }, { id: 2, number: "B" },
  ];
  assert.deepEqual(transferLines(lines, 1).map((l) => l.number), ["B", "C"]);
  assert.deepEqual(transferLines([{ id: 1, number: "A" }], 1), []);
  assert.deepEqual(transferLines(undefined, 1), []);
});

test("transferStops: jen zastávky se 2+ linkami, nejvytíženější první, smyčka se nepočítá dvakrát", () => {
  const route = (...ids) => ({ stops: ids.map((id, i) => ({ id, position: i + 1 })) });
  const network = {
    stops: [{ id: 1, name: "Ada" }, { id: 2, name: "Byte" }, { id: 3, name: "Cache" }, { id: 4, name: "Delta" }],
    lines: [
      { id: 10, routes: [route(1, 2, 1), route(1, 2)] },
      { id: 11, routes: [route(2, 3)] },
      { id: 12, routes: [route(2, 1, 4)] },
    ],
  };
  const result = transferStops(network);
  assert.deepEqual(result.map((s) => [s.name, s.lines.map((l) => l.id)]), [["Byte", [10, 11, 12]], ["Ada", [10, 12]]]);
  assert.equal(transferStops(network, 1).length, 1);
  assert.deepEqual(transferStops(null), []);
});
