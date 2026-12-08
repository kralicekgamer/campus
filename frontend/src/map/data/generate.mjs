// Generátor mapy: čtverec SIZE × SIZE s ulicemi a budovami v evropském stylu
// (nepravidelná, mírně šikmá mřížka, domy po obvodu bloků kolem dvorů, občas park).
// Spuštění (z campus/frontend): node src/map/data/generate.mjs → přepíše map.json.
// Pevný seed = stejný výstup při každém spuštění; jiné město = změnit SEED.
import { writeFileSync } from "node:fs";

const SIZE = 64; // ulice po 3–5 jednotkách → zhruba 15 bloků na stranu; pohled max 44 (MAX_VIEW), zbytek se doposune
const SEED = 20261208;
const WIDTH = { main: 0.7, street: 0.4 };
const SIDEWALK = 0.15; // mezera mezi krajem ulice a domem
const HOUSE_GAP = 0.04;

let seed = SEED;
function rand() {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + rand() * (b - a);
const r2 = (v) => Math.round(v * 100) / 100;

// --- přímky ulic ---
// Svislá: x = a + s·y, vodorovná: y = a + s·x. Okraje mapy jsou "přímky" s nulovou šířkou.
function streetLines() {
  const lines = [{ a: 0, s: 0, border: true }];
  for (let p = between(2, 3.5); p < SIZE - 2.5; p += between(3, 5)) lines.push({ a: p, s: between(-0.06, 0.06) });
  lines.push({ a: SIZE, s: 0, border: true });
  // hlavní třída = vnitřní ulice nejblíž středu
  const inner = lines.filter((l) => !l.border);
  inner.reduce((m, l) => (Math.abs(l.a - SIZE / 2) < Math.abs(m.a - SIZE / 2) ? l : m)).main = true;
  // šikmost posune ulici, takže ji vycentrujeme na původní pozici uprostřed mapy
  for (const l of inner) l.a -= l.s * (SIZE / 2);
  return lines;
}
const V = streetLines();
const H = streetLines();

// Průsečík svislé v a vodorovné h (s ofsety posunutých přímek).
function cross(v, h) {
  const x = (v.a + v.s * h.a) / (1 - v.s * h.s);
  return [x, h.a + h.s * x];
}

// Úsek ulice mezi dvěma sousedními příčnými ulicemi může chybět (blok se spojí, slepá ulice).
// removed[dir][lineIndex][segmentIndex]
const removed = { v: V.map(() => []), h: H.map(() => []) };
for (const [dir, lines, other] of [["v", V, H], ["h", H, V]]) {
  lines.forEach((l, i) => {
    if (l.border || l.main) return;
    for (let k = 1; k < other.length - 2; k++) removed[dir][i][k] = rand() < 0.15;
  });
}

// Odsazení domů od osy přímky: okraj mapy 0, chybějící úsek jen průchod mezi domy.
const halfWidth = (l, isRemoved) => (l.border ? 0 : isRemoved ? 0.3 : WIDTH[l.main ? "main" : "street"] / 2 + SIDEWALK);

// --- silnice: lomené čáry po přímkách, přerušené v odstraněných úsecích ---
const roads = [];
for (const [dir, lines, other] of [["v", V, H], ["h", H, V]]) {
  lines.forEach((l, i) => {
    if (l.border) return;
    let run = [];
    const flush = () => {
      if (run.length > 1) roads.push({ type: l.main ? "main" : "street", points: run.map((p) => p.map(r2)) });
      run = [];
    };
    for (let k = 0; k < other.length - 1; k++) {
      const [p, q] = dir === "v" ? [cross(l, other[k]), cross(l, other[k + 1])] : [cross(other[k], l), cross(other[k + 1], l)];
      if (removed[dir][i][k]) {
        flush();
        continue;
      }
      if (!run.length) run.push(p);
      run.push(q);
    }
    flush();
  });
}

// --- bloky a budovy ---
const shift = (l, d) => ({ ...l, a: l.a + d * Math.hypot(1, l.s) });
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k];
const len = (p) => Math.hypot(p[0], p[1]);

// Obdélníky (přesněji kosodélníky podle tvaru bloku) se nesmí překrývat: SAT test.
function overlaps(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length], poly[i]);
      const n = [-e[1], e[0]];
      const proj = (P) => P.map((p) => p[0] * n[0] + p[1] * n[1]);
      const [a, b] = [proj(A), proj(B)];
      if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false;
    }
  }
  return true;
}

const buildings = [];
const parks = [];

for (let i = 0; i < V.length - 1; i++) {
  for (let j = 0; j < H.length - 1; j++) {
    // vnitřní obrys bloku = přímky posunuté o polovinu šířky ulice + chodník
    const left = shift(V[i], halfWidth(V[i], removed.v[i][j]));
    const right = shift(V[i + 1], -halfWidth(V[i + 1], removed.v[i + 1][j]));
    const top = shift(H[j], halfWidth(H[j], removed.h[j][i]));
    const bottom = shift(H[j + 1], -halfWidth(H[j + 1], removed.h[j + 1][i]));
    const Q = [cross(left, top), cross(right, top), cross(right, bottom), cross(left, bottom)]; // po směru hodinek

    if (rand() < 0.1) {
      parks.push({ points: Q.map((p) => p.map(r2)) });
      continue;
    }

    const minSide = Math.min(len(sub(Q[1], Q[0])), len(sub(Q[2], Q[1])), len(sub(Q[3], Q[2])), len(sub(Q[0], Q[3])));
    const depth = Math.min(between(1, 1.6), minSide / 2 - 0.2);
    if (depth < 0.7) {
      buildings.push({ points: Q }); // malý blok = jedna budova
      continue;
    }

    const placed = [];
    // Pro každou stranu: řada domů od rohu k rohu, hloubka směrem dovnitř bloku.
    // Boční strany (1, 3) začínají a končí o hloubku dál, ať se nekříží s rohovými domy.
    for (let side = 0; side < 4; side++) {
      const from = Q[side];
      const to = Q[(side + 1) % 4];
      const edge = sub(to, from);
      const L = len(edge);
      const dirE = mul(edge, 1 / L);
      const inward = [-dirE[1], dirE[0]]; // pro pořadí po směru hodinek (osa y dolů) míří dovnitř
      const margin = side % 2 ? depth * 1.15 + HOUSE_GAP : 0; // rezerva na šikmost rohu
      // V rohu bloku jde zadní hrana domu podél sousední strany (blok je šikmý), jinak by dům přečníval do ulice.
      const along = (corner, other) => {
        const d = mul(sub(other, corner), 1 / len(sub(other, corner)));
        return mul(d, depth / (d[0] * inward[0] + d[1] * inward[1]));
      };
      const backAtStart = along(from, Q[(side + 3) % 4]);
      const backAtEnd = along(to, Q[(side + 2) % 4]);
      let t = margin;
      while (t < L - margin - 0.5) { // zbytek < 0.5 = mezera, ne dům nulové šířky
        let w = between(1, 2);
        if (L - margin - (t + w) < 1) w = L - margin - t; // zbytek připojit k poslednímu domu
        const end = t + w >= L - 0.01;
        const p0 = add(from, mul(dirE, t));
        const p1 = add(from, mul(dirE, end ? L : t + w - HOUSE_GAP));
        const back0 = t === 0 ? backAtStart : mul(inward, depth);
        const back1 = end ? backAtEnd : mul(inward, depth);
        const house = [p0, p1, add(p1, back1), add(p0, back0)];
        if (!placed.some((o) => overlaps(o, house))) placed.push(house);
        t += w;
      }
    }
    for (const h of placed) buildings.push({ points: h });
  }
}

const out = {
  _popis: `Vygenerováno skriptem generate.mjs (seed ${SEED}) – needitovat ručně. Čtverec ${SIZE}×${SIZE}, osa y dolů.`,
  size: SIZE,
  roads,
  parks,
  buildings: buildings.map((b, i) => ({ id: `b${i + 1}`, points: b.points.map((p) => p.map(r2)) })),
};

// Jeden objekt na řádek: čitelné diffy, malý soubor.
const json = `{\n${Object.entries(out)
  .map(([k, v]) => `"${k}": ${Array.isArray(v) ? `[\n${v.map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n]` : JSON.stringify(v)}`)
  .join(",\n")}\n}\n`;
writeFileSync(new URL("./map.json", import.meta.url), json);
console.log(`map.json: ${roads.length} ulic, ${out.buildings.length} budov, ${parks.length} parků`);
