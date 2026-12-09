// Kontrola vygenerované mapy (map.json): vše uvnitř čtverce, domy mimo ulice a bez překryvů.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const map = JSON.parse(readFileSync(new URL("./map.json", import.meta.url), "utf8"));
const WIDTH = { main: 0.7, street: 0.4 }; // stejné jako generate.mjs a map.css
const P = (pts) => pts.map(([x, y]) => ({ x, y }));

function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

function segmentDistance(a, b, c, d) {
  if (segmentsCross(a, b, c, d)) return 0;
  return Math.min(pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d), pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b));
}

// SAT: konvexní polygony se překrývají, když je nerozdělí žádná osa z jejich hran.
function overlaps(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const n = { x: a.y - b.y, y: b.x - a.x };
      const pa = A.map((p) => p.x * n.x + p.y * n.y);
      const pb = B.map((p) => p.x * n.x + p.y * n.y);
      if (Math.max(...pa) <= Math.min(...pb) + 1e-9 || Math.max(...pb) <= Math.min(...pa) + 1e-9) return false;
    }
  }
  return true;
}

test("mapa má rozumný počet ulic a budov", () => {
  assert.ok(map.roads.length >= 6, `jen ${map.roads.length} ulic`);
  assert.ok(map.buildings.length >= 100, `jen ${map.buildings.length} budov`);
});

test("všechny body leží ve čtverci mapy", () => {
  for (const shape of [...map.roads, ...map.parks, ...map.buildings]) {
    for (const [x, y] of shape.points) {
      assert.ok(x >= 0 && x <= map.size && y >= 0 && y <= map.size, `bod [${x}, ${y}] je mimo mapu`);
    }
  }
});

test("budovy nezasahují do ulic", () => {
  for (const b of map.buildings) {
    const pts = P(b.points);
    for (const r of map.roads) {
      const rp = P(r.points);
      for (let k = 0; k < rp.length - 1; k++) {
        for (let i = 0; i < pts.length; i++) {
          const d = segmentDistance(pts[i], pts[(i + 1) % pts.length], rp[k], rp[k + 1]);
          assert.ok(d >= WIDTH[r.type] / 2 + 0.05, `${b.id} je ${d.toFixed(2)} od osy ulice (${r.type})`);
        }
      }
    }
  }
});

test("budovy se nepřekrývají", () => {
  const polys = map.buildings.map((b) => ({ id: b.id, pts: P(b.points) }));
  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      assert.ok(!overlaps(polys[i].pts, polys[j].pts), `${polys[i].id} se překrývá s ${polys[j].id}`);
    }
  }
});

test("budovy nestojí v řece", () => {
  const rp = P(map.river.points);
  for (const b of map.buildings) {
    const pts = P(b.points);
    for (let i = 0; i < pts.length; i++) {
      for (let k = 0; k < rp.length - 1; k++) {
        const d = segmentDistance(pts[i], pts[(i + 1) % pts.length], rp[k], rp[k + 1]);
        assert.ok(d > map.river.width / 2, `${b.id} zasahuje do řeky`);
      }
    }
  }
});
