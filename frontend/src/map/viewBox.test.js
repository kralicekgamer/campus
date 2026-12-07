import { test } from "node:test";
import assert from "node:assert/strict";
import { panViewBox, zoomViewBox } from "./viewBox.js";

const vb = { x: 0, y: 0, width: 10, height: 10 };

test("zoom drží bod pod kurzorem na místě", () => {
  const z = zoomViewBox(vb, 0.5, { x: 8, y: 2 });
  assert.deepEqual(z, { x: 4, y: 1, width: 5, height: 5 });
  // relativní poloha kurzoru ve viewBoxu je stejná před i po
  assert.equal((8 - z.x) / z.width, (8 - vb.x) / vb.width);
});

test("zoom respektuje meze", () => {
  assert.equal(zoomViewBox(vb, 0.01, { x: 5, y: 5 }).width, 1);
  assert.equal(zoomViewBox(vb, 100, { x: 5, y: 5 }).width, 30);
});

test("pinch s posunem prstů posune i viewBox", () => {
  const z = zoomViewBox(vb, 1, { x: 5, y: 5 }, { x: 6, y: 5 });
  assert.deepEqual(z, { x: -1, y: 0, width: 10, height: 10 });
});

test("posun", () => {
  assert.deepEqual(panViewBox(vb, 1, -2), { x: -1, y: 2, width: 10, height: 10 });
});
