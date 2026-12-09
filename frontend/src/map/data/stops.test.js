// Zastávky: stops.csv v backendu se musí shodovat se zadáním a každá zastávka musí na mapě ležet na silnici.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Přesná kopie stops.csv ze zadání Tour de App – souřadnice x, y se nesmí měnit.
const EXPECTED_CSV = `id,name,lines,is_transfer,transfer_lines,x,y,wheelchair_accessible,has_shelter,has_bench,has_ticket_machine,has_display,image_url
1,Turing Terminal,A,false,,20.15,25.85,true,true,true,false,true,
2,Ada Exchange,A;B,true,A;B,39.37,24.84,true,true,true,true,true,
3,Pixel Park,A,false,,57.21,26.66,true,false,true,false,true,
4,Byte Square,A;C,true,A;C,73.79,25.65,true,true,true,true,true,
5,Stack Garden,A,false,,92.9,30.53,false,true,true,false,false,
6,Hopper Hall,B,false,,30.44,6.01,true,true,false,true,true,
7,Compiler Court,B,false,,44.13,39.73,true,false,true,false,true,
8,Kernel Hub,B;C,true,B;C,50.67,56.59,true,true,true,true,true,
9,Syntax Square,B,false,,51.92,72.59,false,true,true,false,true,
10,Lambda Lane,B,false,,58.63,86.35,true,false,true,false,false,
11,Campus Gate,B,false,,65.03,106.23,true,true,true,true,true,
12,Edison East,C,false,,2.11,88.9,false,true,false,false,false,
13,Notebook Quay,C,false,,26.37,74.6,true,false,true,false,true,
14,Library Loop,C,false,,58.21,45.25,true,true,true,false,true,
15,Quantum Commons,C,false,,91.29,15.86,true,true,true,true,false,`;

const parse = (text) => {
  const [head, ...rows] = text.trim().split(/\r?\n/);
  const keys = head.split(",");
  return rows.map((row) => Object.fromEntries(row.split(",").map((v, i) => [keys[i], v])));
};

const csvText = readFileSync(new URL("../../../../backend/products/data/stops.csv", import.meta.url), "utf8");
const stops = parse(csvText);
const map = JSON.parse(readFileSync(new URL("./map.json", import.meta.url), "utf8"));
const previewMaps = [map, ...[20261210, 20261211].map((seed) =>
  JSON.parse(readFileSync(new URL(`./map-seed-${seed}.json`, import.meta.url), "utf8")),
)];

test("stops.csv v backendu se přesně shoduje se zadáním", () => {
  assert.equal(csvText.replace(/\r/g, "").trim(), EXPECTED_CSV);
  assert.equal(stops.length, 15);
});

test("mapa převádí souřadnice zastávek jen pevným přepočtem (měřítko 0,25 + posun)", () => {
  assert.equal(map.stopTransform.scale, 0.25);
  assert.equal(typeof map.stopTransform.offset.x, "number");
  assert.equal(typeof map.stopTransform.offset.y, "number");
});

test("každá zastávka leží na mapě uvnitř čtverce a přesně na bodě silnice", () => {
  const { scale, offset } = map.stopTransform;
  const roadPoints = map.roads.flatMap((r) => r.points);
  for (const s of stops) {
    const x = +s.x * scale + offset.x;
    const y = +s.y * scale + offset.y;
    assert.ok(x > 0 && x < map.size && y > 0 && y < map.size, `${s.name} je mimo mapu`);
    assert.ok(
      roadPoints.some(([rx, ry]) => Math.hypot(rx - x, ry - y) < 0.01),
      `${s.name} [${x.toFixed(2)}, ${y.toFixed(2)}] neleží na silnici`,
    );
  }
});

test("všechny tři generované seedy zachovají každou zastávku jako samostatný bod na ulici", () => {
  const expectedSeeds = [3359081467, 20261210, 20261211];
  for (const [index, candidate] of previewMaps.entries()) {
    assert.equal(candidate.seed, expectedSeeds[index]);
    const { scale, offset } = candidate.stopTransform;
    const points = stops.map((s) => [+s.x * scale + offset.x, +s.y * scale + offset.y]);
    for (const [stopIndex, [x, y]] of points.entries()) {
      assert.ok(candidate.roads.some((r) => r.type === "street" && r.points.some(([rx, ry]) => Math.hypot(rx - x, ry - y) < 0.01)),
        `${expectedSeeds[index]}: ${stops[stopIndex].name} neleží na místní ulici`);
    }
  }
  assert.ok(previewMaps.every((candidate) => candidate.roads.every((road) => road.type === "street")));
  const streetNetworks = previewMaps.map((candidate) => JSON.stringify(candidate.roads));
  assert.equal(new Set(streetNetworks).size, previewMaps.length, "každý seed má vytvořit jinou síť");
});
