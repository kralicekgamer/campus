// Kontrola vygenerované mapy (map.json): vše uvnitř čtverce, domy mimo ulice a bez překryvů.
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PREVIEW_SEEDS } from "./seeds.js";

const map = JSON.parse(readFileSync(new URL("./map.json", import.meta.url), "utf8"));
const previewMaps = PREVIEW_SEEDS.slice(1).map((seed) =>
  JSON.parse(readFileSync(new URL(`./map-seed-${seed}.json`, import.meta.url), "utf8")),
);
const ROAD_WIDTH = 0.4; // stejná šířka jako generátor a map.css
const P = (pts) => pts.map(([x, y]) => ({ x, y }));

function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

function segmentDistance(a, b, c, d) {
  if (segmentsCross(a, b, c, d)) return 0;
  return Math.min(
    pointSegmentDistance(a, c, d),
    pointSegmentDistance(b, c, d),
    pointSegmentDistance(c, a, b),
    pointSegmentDistance(d, a, b),
  );
}

// SAT: konvexní polygony se překrývají, když je nerozdělí žádná osa z jejich hran.
function overlaps(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length];
      const n = { x: a.y - b.y, y: b.x - a.x };
      const pa = A.map((p) => p.x * n.x + p.y * n.y);
      const pb = B.map((p) => p.x * n.x + p.y * n.y);
      if (Math.max(...pa) <= Math.min(...pb) + 1e-9 || Math.max(...pb) <= Math.min(...pa) + 1e-9)
        return false;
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
          assert.ok(d >= ROAD_WIDTH / 2 + 0.05, `${b.id} je ${d.toFixed(2)} od osy ulice`);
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

test("všechny seedy jsou bez řeky a mají jedinou kategorii ulic", () => {
  for (const candidate of [map, ...previewMaps]) {
    assert.equal("river" in candidate, false, `seed ${candidate.seed} stále obsahuje řeku`);
    assert.ok(
      candidate.roads.every((road) => road.type === "street"),
      `seed ${candidate.seed} obsahuje hlavní silnici`,
    );
  }
});

test("samostatný frontend vygeneruje tři stejné mapy i bez adresáře backendu", () => {
  const dir = mkdtempSync(join(tmpdir(), "campus-standalone-"));
  try {
    writeFileSync(join(dir, "package.json"), '{"type":"module"}');
    for (const file of ["generate.mjs", "seeds.js", "map.json"]) {
      copyFileSync(new URL(file, import.meta.url), join(dir, file));
    }
    for (const expected of [map, ...previewMaps]) {
      const result = spawnSync(process.execPath, ["generate.mjs", String(expected.seed), "preview.json"], {
        cwd: dir,
        encoding: "utf8",
      });
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(readFileSync(join(dir, "preview.json"), "utf8")), expected);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("stejný seed vygeneruje totožnou mapu", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "campus-map-seed-"));
  try {
    const regeneratedFile = join(tempDir, "map.json");
    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./generate.mjs", import.meta.url)), String(map.seed), regeneratedFile],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    // Git may check the fixture out with CRLF on Windows. The generator always writes LF.
    const fixture = readFileSync(new URL("./map.json", import.meta.url), "utf8");
    assert.equal(readFileSync(regeneratedFile, "utf8"), fixture.replaceAll("\r\n", "\n"));
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test("porovnávací seedy mají domy uvnitř mapy, mimo ulice i mimo sebe", () => {
  for (const candidate of previewMaps) {
    for (const shape of [...candidate.roads, ...candidate.parks, ...candidate.buildings]) {
      for (const [x, y] of shape.points) {
        assert.ok(
          x >= 0 && x <= candidate.size && y >= 0 && y <= candidate.size,
          `seed ${candidate.seed}: bod mimo mapu`,
        );
      }
    }
    for (const [i, building] of candidate.buildings.entries()) {
      const points = P(building.points);
      for (const road of candidate.roads) {
        const roadPoints = P(road.points);
        for (let k = 0; k < roadPoints.length - 1; k++) {
          for (let j = 0; j < points.length; j++) {
            const d = segmentDistance(
              points[j],
              points[(j + 1) % points.length],
              roadPoints[k],
              roadPoints[k + 1],
            );
            assert.ok(d >= ROAD_WIDTH / 2 + 0.05, `seed ${candidate.seed}: ${building.id} zasahuje do ulice`);
          }
        }
      }
      for (let j = i + 1; j < candidate.buildings.length; j++) {
        assert.ok(
          !overlaps(points, P(candidate.buildings[j].points)),
          `seed ${candidate.seed}: budovy se překrývají`,
        );
      }
    }
  }
});
