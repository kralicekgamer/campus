// Kontrola ručně psaných mapových dat: hrany odkazují na existující uzly a budovy nezasahují do silnic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const roads = read("./roads.json");
const buildings = read("./buildings.json");
const nodes = Object.fromEntries(roads.nodes.map((n) => [n.id, n]));

function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}

function segmentDistance(a, b, c, d) {
  if (segmentsCross(a, b, c, d)) return 0;
  return Math.min(pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d), pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b));
}

test("hrany silnic odkazují na existující uzly", () => {
  for (const e of roads.edges) {
    assert.ok(nodes[e.from], `chybí uzel ${e.from}`);
    assert.ok(nodes[e.to], `chybí uzel ${e.to}`);
  }
});

test("budovy nezasahují do silnic", () => {
  for (const b of buildings) {
    const pts = b.points.map(([x, y]) => ({ x, y }));
    for (const e of roads.edges) {
      for (let i = 0; i < pts.length; i++) {
        const d = segmentDistance(pts[i], pts[(i + 1) % pts.length], nodes[e.from], nodes[e.to]);
        assert.ok(d >= 0.15, `${b.id} je ${d.toFixed(2)} od silnice ${e.from}–${e.to}`);
      }
    }
  }
});

function pointInPolygon(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

test("budovy se nepřekrývají", () => {
  const polys = buildings.map((b) => ({ id: b.id, pts: b.points.map(([x, y]) => ({ x, y })) }));
  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      const [A, B] = [polys[i], polys[j]];
      const cross = A.pts.some((p, k) =>
        B.pts.some((q, l) => segmentsCross(p, A.pts[(k + 1) % A.pts.length], q, B.pts[(l + 1) % B.pts.length])),
      );
      const contained = pointInPolygon(A.pts[0], B.pts) || pointInPolygon(B.pts[0], A.pts);
      assert.ok(!cross && !contained, `${A.id} se překrývá s ${B.id}`);
    }
  }
});
