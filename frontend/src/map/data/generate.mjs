// Generátor mapy: čtverec SIZE × SIZE s ulicemi a budovami v evropském stylu, postavený kolem linek MHD.
// 1. Zastávky ze stops.csv (backend) se pevně přepočítají (stopTransform), hodnoty v CSV se nemění.
// 2. Nejvodorovnější linka (A) a nejsvislejší (B) jsou hlavní třídy a zároveň kostra sítě:
//    všechny ulice jsou jejich rovnoběžné kopie, takže je potkávají vždy pod stejným úhlem.
//    Příčné ulice vedou přesně přes zastávky A a B, takže zastávky stojí na křižovatkách.
// 3. Ostatní linky (C) jsou diagonální třídy přes síť; bloky, které protnou, se rozříznou a domy stojí čelem k nim.
//    Blok, kde se diagonála lomí (u zastávky), je náměstíčko (park).
// Spuštění (z campus/frontend): node src/map/data/generate.mjs → přepíše map.json.
// Pevný seed = stejný výstup při každém spuštění; jiné město = změnit SEED.
import { readFileSync, writeFileSync } from "node:fs";

const SIZE = 64;
const SEED = 20261208;
const WIDTH = { main: 0.7, street: 0.4 };
const SIDEWALK = 0.15; // mezera mezi krajem ulice a domem
const HOUSE_GAP = 0.04;
const STOP_SCALE = 0.25; // mapa = CSV × 0,25 + posun na střed; všechny zastávky se vejdou do výchozího pohledu
const BLOCK = 4; // cílová délka bloku mezi zastávkami
const RIVER_W = 2.2; // šířka vodní hladiny
const BANK = 2.2; // zelené nábřeží od kraje vody (park podél řeky)
const SUBURB = 20; // bloky dál od středu zastávek = vilová čtvrť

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

const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const len = (p) => Math.hypot(p[0], p[1]);
const dist = (p, q) => len(sub(p, q));

function pointSegmentDistance(p, a, b) {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return dist(p, add(a, mul(ab, t)));
}
const segmentsCross = (a, b, c, d) => {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const segmentDistance = (a, b, c, d) =>
  segmentsCross(a, b, c, d) ? 0 : Math.min(pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d), pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b));

// --- zastávky a linky ---
const csv = readFileSync(new URL("../../../../backend/products/data/stops.csv", import.meta.url), "utf8").trim().split(/\r?\n/);
const head = csv[0].split(",");
const stops = csv.slice(1).map((line) => Object.fromEntries(line.split(",").map((v, i) => [head[i], v])));
const xs = stops.map((s) => +s.x);
const ys = stops.map((s) => +s.y);
const stopTransform = {
  scale: STOP_SCALE,
  offset: {
    x: r2(SIZE / 2 - ((Math.min(...xs) + Math.max(...xs)) / 2) * STOP_SCALE),
    y: r2(SIZE / 2 - ((Math.min(...ys) + Math.max(...ys)) / 2) * STOP_SCALE),
  },
};
const stopPos = (s) => [+s.x * STOP_SCALE + stopTransform.offset.x, +s.y * STOP_SCALE + stopTransform.offset.y];

// Pořadí zastávek na lince (CSV ho neudává): od zastávky nejdál od těžiště linky vždy k nejbližší další.
function route(points) {
  const c = mul(points.reduce(add, [0, 0]), 1 / points.length);
  let cur = points.reduce((a, p) => (dist(p, c) > dist(a, c) ? p : a));
  const left = new Set(points.filter((p) => p !== cur));
  const out = [cur];
  while (left.size) {
    cur = [...left].reduce((a, p) => (dist(p, cur) < dist(a, cur) ? p : a));
    left.delete(cur);
    out.push(cur);
  }
  return out;
}

const lines = [...new Set(stops.flatMap((s) => s.lines.split(";")))].sort().map((id) => {
  const pts = route(stops.filter((s) => s.lines.split(";").includes(id)).map(stopPos));
  const d = sub(pts.at(-1), pts[0]);
  return { id, pts, slope: Math.abs(d[1] / d[0]) };
});
const lineH = lines.reduce((a, l) => (l.slope < a.slope ? l : a)); // kostra vodorovných ulic
const lineV = lines.reduce((a, l) => (l.slope > a.slope ? l : a)); // kostra svislých ulic
const diagonals = lines.filter((l) => l !== lineH && l !== lineV);

// Lomená čára jako funkce: hodnota v bodě t, za koncem pokračuje směrem krajního úseku.
function piecewise(pairs) {
  const p = [...pairs].sort((a, b) => a[0] - b[0]);
  return (t) => {
    let k = 1;
    while (k < p.length - 1 && t > p[k][0]) k++;
    const [t0, v0] = p[k - 1];
    const [t1, v1] = p[k];
    return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  };
}
const fH = piecewise(lineH.pts); // y = fH(x) + dv … vodorovné ulice
const fV = piecewise(lineV.pts.map(([x, y]) => [y, x])); // x = fV(y) + du … svislé ulice

// Průsečík svislé (du) a vodorovné (dv) ulice. Sklony jsou malé, iterace rychle konverguje.
function cross(v, h) {
  let x = SIZE / 2;
  let y = 0;
  for (let k = 0; k < 40; k++) {
    y = fH(x) + h.d;
    x = fV(y) + v.d;
  }
  return [x, y];
}

// Posuny ulic jedné rodiny: povinné (přes zastávky, 0 = linka) a mezi nimi rovnoměrně po ~BLOCK,
// za krajními zastávkami náhodně po 3–5 až kousek za okraj mapy.
function offsets(forced, lo, hi) {
  const f = [...new Set(forced.map(r2))].sort((a, b) => a - b);
  const out = [];
  for (let k = 0; k < f.length; k++) {
    out.push(f[k]);
    if (k === f.length - 1) break;
    const n = Math.max(0, Math.round((f[k + 1] - f[k]) / BLOCK) - 1);
    for (let i = 1; i <= n; i++) out.push(f[k] + ((f[k + 1] - f[k]) * i) / (n + 1));
  }
  for (let d = f[0] - between(3, 5); d > lo; d -= between(3, 5)) out.unshift(d);
  out.unshift(lo - 2);
  for (let d = f.at(-1) + between(3, 5); d < hi; d += between(3, 5)) out.push(d);
  out.push(hi + 2);
  return out.map((d) => ({ d, main: d === 0 }));
}
const samples = Array.from({ length: SIZE + 1 }, (_, i) => i);
const V = offsets(
  [0, ...lineH.pts.map(([x, y]) => x - fV(y))],
  -Math.max(...samples.map(fV)),
  SIZE - Math.min(...samples.map(fV)),
);
const H = offsets(
  [0, ...lineV.pts.map(([x, y]) => y - fH(x))],
  -Math.max(...samples.map(fH)),
  SIZE - Math.min(...samples.map(fH)),
);
const grid = V.map((v) => H.map((h) => cross(v, h))); // grid[i][j] = křižovatka V[i] × H[j]

// --- řeka ---
// Vede místem bez zastávek: jižně od Notebook Quay (nábřeží) a mezi Syntax Square a Lambda Lane.
// Kontrolní body jsou v souřadnicích mapy, Chaikin je zaoblí. Test hlídá, že žádná zastávka není ve vodě.
function chaikin(pts, times) {
  for (let k = 0; k < times; k++) {
    pts = [pts[0], ...pts.slice(0, -1).flatMap((p, i) => [add(mul(p, 0.75), mul(pts[i + 1], 0.25)), add(mul(p, 0.25), mul(pts[i + 1], 0.75))]), pts.at(-1)];
  }
  return pts;
}
const river = chaikin(
  [[-3, 47], [9, 46.4], [16, 44.6], [21.5, 42.4], [25, 39.8], [29, 38.8], [33.5, 38], [39, 36.4], [46, 34.6], [53, 35], [60, 33.4], [67, 32.5]],
  3,
);
const riverSegs = river.slice(1).map((q, k) => [river[k], q]);
const riverDistance = (p) => Math.min(...riverSegs.map(([a, b]) => pointSegmentDistance(p, a, b)));
const crossesRiver = (p, q) => riverSegs.some(([a, b]) => segmentsCross(p, q, a, b));

// Úsek ulice mezi dvěma sousedními příčnými může chybět (blok se spojí, slepá ulice). Hlavní třídy nikdy.
// Přes řeku vedou mosty jen hlavní třídy a asi každá čtvrtá ulice, ostatní končí na nábřeží.
const removed = { v: V.map(() => []), h: H.map(() => []) };
const cut = (l, p, q) => !l.main && (crossesRiver(p, q) ? rand() > 0.25 : rand() < 0.07);
V.forEach((l, i) => H.forEach((_, j) => (removed.v[i][j] = j < H.length - 1 && cut(l, grid[i][j], grid[i][j + 1]))));
H.forEach((l, j) => V.forEach((_, i) => (removed.h[j][i] = i < V.length - 1 && cut(l, grid[i][j], grid[i + 1][j]))));
const halfWidth = (l, isRemoved) => (isRemoved ? 0.3 : WIDTH[l.main ? "main" : "street"] / 2 + SIDEWALK);

// --- ořez na čtverec mapy ---
// Sutherland–Hodgman pro jednu polorovinu: ponechá body, kde n·p ≥ c.
function clipHalf(poly, n, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dp = dot(n, p) - c;
    const dq = dot(n, q) - c;
    if (dp >= 0) out.push(p);
    if (dp * dq < 0) out.push(add(p, mul(sub(q, p), dp / (dp - dq))));
  }
  return out;
}
const SQUARE = [[[1, 0], 0], [[-1, 0], -SIZE], [[0, 1], 0], [[0, -1], -SIZE]];
const clipSquare = (poly) => SQUARE.reduce((p, [n, c]) => (p.length ? clipHalf(p, n, c) : p), poly);
const area = (poly) => Math.abs(poly.reduce((s, p, i) => s + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0)) / 2;

// Lomená čára oříznutá na čtverec (Liang–Barsky po úsecích); může se rozpadnout na víc kusů.
function clipPolyline(points) {
  const pieces = [];
  let cur = [];
  for (let k = 0; k < points.length - 1; k++) {
    const p = points[k];
    const d = sub(points[k + 1], p);
    let t0 = 0;
    let t1 = 1;
    for (const [n, c] of SQUARE) {
      const den = dot(n, d);
      const num = c - dot(n, p);
      if (den === 0) {
        if (num > 0) t0 = 2;
      } else if (den > 0) t0 = Math.max(t0, num / den);
      else t1 = Math.min(t1, num / den);
    }
    if (t0 >= t1) {
      if (cur.length > 1) pieces.push(cur);
      cur = [];
      continue;
    }
    const a = add(p, mul(d, t0));
    const b = add(p, mul(d, t1));
    if (!cur.length) cur.push(a);
    cur.push(b);
    if (t1 < 1) {
      pieces.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces;
}

// --- silnice ---
const roads = [];
const pushRoad = (type, points) => {
  for (const piece of clipPolyline(points)) roads.push({ type, points: piece.map((p) => p.map(r2)) });
};
for (const [dir, fam, other] of [["v", V, H], ["h", H, V]]) {
  fam.forEach((l, i) => {
    let run = [];
    const flush = () => {
      if (run.length > 1) pushRoad(l.main ? "main" : "street", run);
      run = [];
    };
    for (let k = 0; k < other.length - 1; k++) {
      const [p, q] = dir === "v" ? [grid[i][k], grid[i][k + 1]] : [grid[k][i], grid[k + 1][i]];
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
// Diagonály: přes zastávky a dál směrem krajních úseků až za okraj mapy.
const diagonalRoads = diagonals.map(({ pts }) => {
  const out = (a, b) => add(a, mul(sub(a, b), (2 * SIZE) / dist(a, b)));
  return [out(pts[0], pts[1]), ...pts, out(pts.at(-1), pts.at(-2))];
});
for (const d of diagonalRoads) pushRoad("main", d);

// --- bloky a budovy ---
const intersect = ([p, e], [q, f]) => {
  const det = e[0] * f[1] - e[1] * f[0];
  return add(p, mul(e, ((q[0] - p[0]) * f[1] - (q[1] - p[1]) * f[0]) / det));
};
// Vnitřní obrys bloku: každá strana posunutá dovnitř o svou šířku (pořadí po směru hodinek, osa y dolů).
function inset(Q, d) {
  const sides = Q.map((p, i) => {
    const e = sub(Q[(i + 1) % Q.length], p);
    return [add(p, mul([-e[1], e[0]], d[i] / len(e))), e];
  });
  return sides.map((s, i) => intersect(sides[(i + Q.length - 1) % Q.length], s));
}

// Bod uvnitř konvexního polygonu po směru hodinek (osa y dolů).
const pointInPoly = (p, poly) =>
  poly.every((q, i) => {
    const e = sub(poly[(i + 1) % poly.length], q);
    return e[0] * (p[1] - q[1]) - e[1] * (p[0] - q[0]) >= -1e-9;
  });
const polyNearSegment = (poly, a, b, w) =>
  pointInPoly(a, poly) || poly.some((p, i) => segmentDistance(p, poly[(i + 1) % poly.length], a, b) < w);

// Obdélníky (přesněji kosodélníky podle tvaru bloku) se nesmí překrývat: SAT test.
function overlaps(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length], poly[i]);
      const n = [-e[1], e[0]];
      const [a, b] = [A.map((p) => dot(p, n)), B.map((p) => dot(p, n))];
      if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false;
    }
  }
  return true;
}

// Domy po obvodu konvexního bloku (po směru hodinek): řada domů podél každé strany, hloubka dovnitř.
function fillBlock(Q, out) {
  const n = Q.length;
  if (area(Q) < 0.4) return;
  const sides = Q.map((p, i) => dist(Q[(i + 1) % n], p));
  const depth = Math.min(between(1, 1.6), Math.min(...sides) / 2 - 0.2);
  if (depth < 0.7 || (n !== 4 && area(Q) < 6)) return out.push(Q); // malý blok = jedna budova
  const placed = [];
  for (let side = 0; side < n; side++) {
    const from = Q[side];
    const to = Q[(side + 1) % n];
    const L = sides[side];
    if (L < 1) continue;
    const dirE = mul(sub(to, from), 1 / L);
    const inward = [-dirE[1], dirE[0]];
    const margin = side % 2 ? depth * 1.15 + HOUSE_GAP : 0; // boční strany začínají za rohovými domy
    // V rohu jde zadní hrana domu podél sousední strany, jinak by dům přečníval do ulice.
    const along = (corner, other) => {
      const d = mul(sub(other, corner), 1 / dist(other, corner));
      const k = dot(d, inward);
      return k > 0.3 ? mul(d, depth / k) : mul(inward, depth);
    };
    const backAtStart = along(from, Q[(side + n - 1) % n]);
    const backAtEnd = along(to, Q[(side + 2) % n]);
    let t = margin;
    while (t < L - margin - 0.5) {
      let w = between(1, 2);
      if (L - margin - (t + w) < 1) w = L - margin - t;
      const end = t + w >= L - 0.01;
      const p0 = add(from, mul(dirE, t));
      const p1 = add(from, mul(dirE, end ? L : t + w - HOUSE_GAP));
      const house = [p0, p1, add(p1, end ? backAtEnd : mul(inward, depth)), add(p0, t === 0 ? backAtStart : mul(inward, depth))];
      // dům musí zůstat v bloku (ostré rohy rozříznutých bloků) a nesmí se překrývat
      if (house.every((p) => pointInPoly(p, Q)) && !placed.some((o) => overlaps(o, house))) placed.push(house);
      t += w;
    }
  }
  out.push(...placed);
}

// Vilová čtvrť: samostatné domky odsazené od ulice, mezi nimi zahrady.
function fillVillas(Q, out) {
  const n = Q.length;
  const placed = [];
  for (let side = 0; side < n; side++) {
    const from = Q[side];
    const L = dist(Q[(side + 1) % n], from);
    const dirE = mul(sub(Q[(side + 1) % n], from), 1 / L);
    const inward = [-dirE[1], dirE[0]];
    for (let t = between(0.6, 1); t < L - 1.4; t += between(1.5, 2.3)) {
      const w = between(0.7, 1.1);
      const p0 = add(add(from, mul(dirE, t)), mul(inward, between(0.3, 0.5)));
      const d = mul(inward, between(0.7, 1));
      const house = [p0, add(p0, mul(dirE, w)), add(add(p0, mul(dirE, w)), d), add(p0, d)];
      if (house.every((p) => pointInPoly(p, Q)) && !placed.some((o) => overlaps(o, house))) placed.push(house);
    }
  }
  out.push(...placed);
}
const center = mul(stops.map(stopPos).reduce(add, [0, 0]), 1 / stops.length);

const DIAG_CLEAR = WIDTH.main / 2 + SIDEWALK;
const diagSegments = diagonalRoads.flatMap((d) => d.slice(1).map((q, k) => [d[k], q]));
const buildings = [];
const parks = [];

for (let i = 0; i < V.length - 1; i++) {
  for (let j = 0; j < H.length - 1; j++) {
    const Q = inset([grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]], [
      halfWidth(H[j], removed.h[j][i]),
      halfWidth(V[i + 1], removed.v[i + 1][j]),
      halfWidth(H[j + 1], removed.h[j + 1][i]),
      halfWidth(V[i], removed.v[i][j]),
    ]);
    if (Q.every((p) => p[0] < 0) || Q.every((p) => p[0] > SIZE) || Q.every((p) => p[1] < 0) || Q.every((p) => p[1] > SIZE)) continue;

    const hits = diagSegments.filter(([a, b]) => polyNearSegment(Q, a, b, DIAG_CLEAR));
    let pieces = [Q];
    if (hits.length > 1) {
      // diagonála se v bloku lomí (u zastávky) → náměstíčko
      parks.push(Q);
      continue;
    }
    if (hits.length === 1) {
      // rozříznout blok podél diagonály: dvě části odsazené o půl třídy + chodník
      const [a, b] = hits[0];
      const e = mul(sub(b, a), 1 / dist(a, b));
      const nrm = [-e[1], e[0]];
      const c = dot(nrm, a);
      pieces = [clipHalf(Q, nrm, c + DIAG_CLEAR), clipHalf(Q, mul(nrm, -1), -c + DIAG_CLEAR)].filter((p) => p.length >= 3);
    } else if (rand() < 0.04) {
      parks.push(Q);
      continue;
    }
    const suburb = dist(mul(Q.reduce(add, [0, 0]), 1 / Q.length), center) > SUBURB;
    for (const piece of pieces) (suburb ? fillVillas : fillBlock)(piece, buildings);
  }
}

// Zaokrouhlí na setiny a vyhodí body, které po zaokrouhlení splynou (i poslední s prvním).
const inSquare = (poly) =>
  clipSquare(poly)
    .map((p) => p.map(r2))
    .filter((p, i, a) => dist(p, a[(i + a.length - 1) % a.length]) > 1e-6);
const dry = (poly) => poly.every((p, i) => riverDistance(p) > RIVER_W / 2 + 0.6 && !riverSegs.some(([a, b]) => segmentsCross(p, poly[(i + 1) % poly.length], a, b)));
// Kontrola překryvů až nad zaokrouhlenými domy (zaokrouhlení i rozříznuté bloky můžou vyrobit drobný překryv).
const outBuildings = [];
for (const b of buildings.map(inSquare)) {
  if (b.length >= 3 && area(b) > 0.05 && dry(b) && !outBuildings.some((o) => overlaps(o, b))) outBuildings.push(b);
}
const outParks = parks.map(inSquare).filter((p) => p.length >= 3 && area(p) > 0.05);

// --- stromy: v parcích náhodně v mřížce, na nábřeží v řadě podél vody ---
const trees = [];
const insideBy = (p, poly, m) => {
  const sign = Math.sign(area(poly) && poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * q[1], 0));
  return poly.every((q, i) => {
    const e = sub(poly[(i + 1) % poly.length], q);
    return (sign * (e[0] * (p[1] - q[1]) - e[1] * (p[0] - q[0]))) / len(e) >= m;
  });
};
for (const park of outParks) {
  const bx = park.map((p) => p[0]);
  const by = park.map((p) => p[1]);
  for (let x = Math.min(...bx); x < Math.max(...bx); x += 0.7) {
    for (let y = Math.min(...by); y < Math.max(...by); y += 0.7) {
      const p = [x + between(-0.2, 0.2), y + between(-0.2, 0.2)];
      if (rand() < 0.65 && insideBy(p, park, 0.3)) trees.push([...p, between(0.22, 0.32)]);
    }
  }
}
for (const [a, b] of riverSegs) {
  const e = mul(sub(b, a), 1 / dist(a, b));
  for (let t = between(0, 0.6); t < dist(a, b); t += between(0.5, 1.1)) {
    for (const side of [-1, 1]) {
      if (rand() < 0.45) continue; // mezery, ať to není alej podle pravítka
      const p = add(add(a, mul(e, t)), mul([-e[1], e[0]], side * (RIVER_W / 2 + between(0.45, 1.8))));
      if (p[0] > 0.3 && p[0] < SIZE - 0.3 && p[1] > 0.3 && p[1] < SIZE - 0.3 && riverDistance(p) > RIVER_W / 2 + 0.4) trees.push([...p, between(0.18, 0.34)]);
    }
  }
}

// Výchozí pohled: všechny zastávky s okrajem (vpravo navíc na popisky).
const sp = stops.map(stopPos);
const minX = Math.min(...sp.map((p) => p[0])) - 2;
const minY = Math.min(...sp.map((p) => p[1])) - 2;
const home = {
  x: r2(minX),
  y: r2(minY),
  width: r2(Math.max(...sp.map((p) => p[0])) + 6 - minX),
  height: r2(Math.max(...sp.map((p) => p[1])) + 2 - minY),
};

const out = {
  _popis: `Vygenerováno skriptem generate.mjs (seed ${SEED}) – needitovat ručně. Čtverec ${SIZE}×${SIZE}, osa y dolů. Zastávka (x, y z CSV/API) leží na [x·scale + offset.x, y·scale + offset.y]. home = výchozí pohled se všemi zastávkami.`,
  size: SIZE,
  stopTransform,
  home,
  river: { width: RIVER_W, bank: BANK, points: river.map((p) => p.map(r2)) },
  trees: trees.map((t) => t.map(r2)),
  roads,
  parks: outParks.map((p) => ({ points: p.map((q) => q.map(r2)) })),
  buildings: outBuildings.map((b, i) => ({ id: `b${i + 1}`, points: b.map((p) => p.map(r2)) })),
};

// Jeden objekt na řádek: čitelné diffy, malý soubor.
const json = `{\n${Object.entries(out)
  .map(([k, v]) => `"${k}": ${Array.isArray(v) ? `[\n${v.map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n]` : JSON.stringify(v)}`)
  .join(",\n")}\n}\n`;
writeFileSync(new URL("./map.json", import.meta.url), json);
console.log(
  `map.json: ${roads.length} ulic, ${out.buildings.length} budov, ${out.parks.length} parků, ${trees.length} stromů; kostra ${lineH.id} + ${lineV.id}, diagonála ${diagonals.map((d) => d.id).join(", ")}; home ${JSON.stringify(home)}`,
);
