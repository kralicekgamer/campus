import { test } from "node:test";
import assert from "node:assert/strict";
import { orderedStops, pickRoute } from "./lineRoutes.js";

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
