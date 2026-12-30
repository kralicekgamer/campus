import { test } from "node:test";
import assert from "node:assert/strict";
import { clampViewBox, fitViewBox, maxWidth, panViewBox, zoomViewBox } from "./viewBox.js";

const SIZE = 24;
const vb = { x: 4, y: 4, width: 8, height: 8 }; // aspect 1

test("zoom drží bod pod kurzorem na místě", () => {
  const z = zoomViewBox(vb, 0.5, { x: 8, y: 6 }, { x: 8, y: 6 }, SIZE, 1);
  assert.deepEqual(z, { x: 6, y: 5, width: 4, height: 4 });
  assert.equal((8 - z.x) / z.width, (8 - vb.x) / vb.width);
});

test("zoom respektuje meze: max přiblížení a max oddálení = celý čtverec", () => {
  assert.equal(zoomViewBox(vb, 0.01, { x: 8, y: 8 }, { x: 8, y: 8 }, SIZE, 1).width, 3);
  assert.deepEqual(zoomViewBox(vb, 100, { x: 8, y: 8 }, { x: 8, y: 8 }, SIZE, 1), {
    x: 0,
    y: 0,
    width: 24,
    height: 24,
  });
});

test("max oddálení podle tvaru obrazovky: na šířku celá šířka, na výšku celá výška", () => {
  assert.equal(maxWidth(SIZE, 16 / 9), 24);
  assert.equal(maxWidth(SIZE, 9 / 16), (24 * 9) / 16);
});

test("výchozí pohled obsáhne celý box na PC i na telefonu", () => {
  const box = { x: 18, y: 17, width: 31, height: 29 };
  for (const aspect of [2, 16 / 9, 9 / 16, 0.5]) {
    const v = fitViewBox(box, 64, aspect);
    assert.ok(
      v.x <= box.x &&
        v.y <= box.y &&
        v.x + v.width >= box.x + box.width &&
        v.y + v.height >= box.y + box.height,
      `aspect ${aspect}`,
    );
    assert.ok(Math.abs(v.width / v.height - aspect) < 1e-9);
  }
});

test("posun se zastaví na okraji mapy", () => {
  assert.deepEqual(panViewBox(vb, 100, -100, SIZE, 1), { x: 0, y: 16, width: 8, height: 8 });
});

test("pohled na šířku nikdy nepřesáhne čtverec", () => {
  const c = clampViewBox({ x: -5, y: 20, width: 40, height: 1 }, SIZE, 2);
  assert.deepEqual(c, { x: 0, y: 12, width: 24, height: 12 });
});
