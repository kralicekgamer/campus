import { test } from "node:test";
import assert from "node:assert/strict";
import { liveNetwork } from "./liveNetwork.js";
import { buildSchema } from "../networkSchema.js";

const stops = [1, 2, 3].map((id) => ({ id, name: String(id), x: id, y: 1 }));
const map = {
  stops,
  roads: [
    {
      points: [
        [0, 1],
        [4, 1],
      ],
    },
  ],
  lines: [
    {
      stops: [1, 2],
      points: [
        [1, 1],
        [2, 1],
      ],
    },
  ],
};
const route = (id, ids) => ({ id, stops: ids.map((n, i) => ({ ...stops[n - 1], position: i + 1 })) });
const badge = { id: 8, number: "D", name: "Purple Line", color: "#9955FF" };
const line = { ...badge, routes: [route(10, [1, 2]), route(11, [2, 1])] };

test("live map preserves matching geometry, takes colours from API and removes deleted lines", () => {
  const result = liveNetwork(map, { stops, lines: [line] });
  assert.equal(result.routes.length, 1);
  assert.equal(result.routes[0].path, "M1,1 L2,1");
  assert.equal(result.routes[0].color, line.color);
  assert.deepEqual(result.stops[0].lines, [badge]);
  const empty = liveNetwork(map, { stops, lines: [] });
  assert.deepEqual(empty.routes, []);
  assert.deepEqual(empty.stops[0].lines, []);
});

test("custom return paths add stops to both the campus map and schematic", () => {
  const lines = [{ ...line, routes: [line.routes[0], route(11, [2, 3, 1])] }];
  const result = liveNetwork(map, { stops, lines });
  assert.equal(result.routes.length, 2);
  assert.match(result.routes[1].path, /3\.000,1\.000/);
  assert.deepEqual(result.stops[2].lines, [badge]);
  assert.equal(buildSchema(lines, stops).stops.length, 3);
});

test("moving or clearing coordinates invalidates stored geometry", () => {
  const moved = [{ ...stops[0], x: 0.5 }, ...stops.slice(1)];
  assert.match(liveNetwork(map, { stops: moved, lines: [line] }).routes[0].path, /0\.500/);
  moved[0].x = null;
  assert.equal(liveNetwork(map, { stops: moved, lines: [line] }).routes.length, 0);
});

test("Výpadek polohy nespojí nesousední zastávky přes chybějící úsek", () => {
  const network = {
    stops: [stops[0], stops[1], { ...stops[2], x: null, y: null }],
    lines: [{ ...line, routes: [route(12, [1, 2, 3, 1])] }],
  };
  const [drawn] = liveNetwork(map, network).routes;
  assert.equal(drawn.routeId, 12);
  assert.equal(drawn.sections.length, 3);
  assert.ok(drawn.sections[0].length >= 2);
  assert.deepEqual(drawn.sections.slice(1), [[], []]);
});
