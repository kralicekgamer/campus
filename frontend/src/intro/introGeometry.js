/*
 * Geometrie úvodní animace. Jednotky světa = jednotky oficiálního logo-white.svg (288,54 × 90,22),
 * takže logo leží v bodě 0,0 a trasa autobusu přesně obkrouží jeho znak.
 */
export const LOGO = { width: 288.54, height: 90.22, crestWidth: 82.44 };
export const BULB = { x: 40.56, y: 40.14 }; // střed žárovky ve znaku

// Otvory paprsků ve znaku [x1, y1, x2, y2] v pořadí, v jakém kolem nich autobus projede.
export const RAYS = [
  [62.02, 48.54, 63.74, 49.2],
  [61.57, 31.51, 63.25, 30.76],
  [49.19, 19.78, 49.85, 18.06],
  [32.14, 20.24, 31.39, 18.56],
  [20.42, 32.61, 18.7, 31.95],
  [20.87, 49.65, 19.19, 50.4],
];

export const ROAD_Y = 97.14; // silnice prochází spodním vrcholem smyčky
const FAR = 1500; // konce trasy jsou vždy mimo obrazovku
const BOTTOM = [41.22, ROAD_Y];

// Šestiúhelník znaku rozšířený o 6 jednotek; jede se proti směru hodin jako looping.
const VERTICES = [
  [BOTTOM[0] - FAR, ROAD_Y],
  BOTTOM,
  [88.44, 69.89],
  [88.44, 7.67],
  [41.22, -6.26],
  [-6, 7.67],
  [-6, 69.89],
  BOTTOM,
  [BOTTOM[0] + FAR, ROAD_Y],
];

function towards(from, to, distance) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const k = distance / length;
  return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
}

/** Lomená čára se zaoblenými rohy (kvadratická křivka rozdělená na krátké úsečky). */
function roundedPolyline(vertices, radius, steps = 12) {
  const points = [vertices[0]];
  for (let i = 1; i < vertices.length - 1; i += 1) {
    const corner = vertices[i];
    const a = towards(corner, vertices[i - 1], radius);
    const b = towards(corner, vertices[i + 1], radius);
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      const u = 1 - t;
      points.push([
        u * u * a[0] + 2 * u * t * corner[0] + t * t * b[0],
        u * u * a[1] + 2 * u * t * corner[1] + t * t * b[1],
      ]);
    }
  }
  points.push(vertices[vertices.length - 1]);
  return points;
}

const POINTS = roundedPolyline(VERTICES, 13);
const LENGTHS = [0];
for (let i = 1; i < POINTS.length; i += 1) {
  LENGTHS.push(LENGTHS[i - 1] + Math.hypot(POINTS[i][0] - POINTS[i - 1][0], POINTS[i][1] - POINTS[i - 1][1]));
}

export const ROUTE_LENGTH = LENGTHS[LENGTHS.length - 1];
export const LOOP_START = FAR; // vzdálenost na trase, kde začíná smyčka
export const LOOP_END = ROUTE_LENGTH - FAR;

/** Vzdálenost na trase pro bod na příjezdové rovince. */
export const distanceAtX = (x) => x - VERTICES[0][0];

/** Bod trasy ve vzdálenosti `s` od začátku. */
export function pointAt(s) {
  const distance = Math.min(Math.max(s, 0), ROUTE_LENGTH);
  let i = 1;
  while (i < LENGTHS.length - 1 && LENGTHS[i] < distance) i += 1;
  const t = (distance - LENGTHS[i - 1]) / (LENGTHS[i] - LENGTHS[i - 1] || 1);
  const [x1, y1] = POINTS[i - 1];
  const [x2, y2] = POINTS[i];
  return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t };
}

/** Část trasy mezi dvěma vzdálenostmi jako body pro canvas. */
export function routeSlice(from, to) {
  if (to <= from) return [];
  const slice = [pointAt(from)];
  POINTS.forEach(([x, y], i) => {
    if (LENGTHS[i] > from && LENGTHS[i] < to) slice.push({ x, y });
  });
  slice.push(pointAt(to));
  return slice;
}

/** Zastávka na smyčce: průsečík trasy s polopřímkou ze středu žárovky přes daný paprsek. */
function stopForRay([x1, y1, x2, y2]) {
  const dx = (x1 + x2) / 2 - BULB.x;
  const dy = (y1 + y2) / 2 - BULB.y;
  for (let i = 2; i < POINTS.length - 1; i += 1) {
    const [ax, ay] = POINTS[i - 1];
    const ex = POINTS[i][0] - ax;
    const ey = POINTS[i][1] - ay;
    const det = ex * dy - ey * dx;
    if (Math.abs(det) < 1e-9) continue;
    const along = (dx * (ay - BULB.y) - dy * (ax - BULB.x)) / det; // 0..1 na úsečce
    const out = (ex * (ay - BULB.y) - ey * (ax - BULB.x)) / det; // násobek směru ven
    if (along >= 0 && along <= 1 && out > 0) {
      return {
        x: ax + ex * along,
        y: ay + ey * along,
        s: LENGTHS[i - 1] + (LENGTHS[i] - LENGTHS[i - 1]) * along,
      };
    }
  }
  throw new Error("Paprsek neprotíná trasu");
}

export const STOPS = RAYS.map(stopForRay);

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Plynulý přechod mezi dvěma záběry { k, x, y } (měřítko a posun v px).
 * Měřítko se mění geometricky (stejně rychlé oddálení po celou dobu) a posun se váže na měřítko,
 * takže záběr drží jeden pevný bod a „neplave“.
 */
export function mixCamera(from, to, t) {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const k = from.k * (to.k / from.k) ** t;
  const span = to.k - from.k;
  const m = Math.abs(span) < from.k * 0.02 ? t : (k - from.k) / span;
  return { k, x: lerp(from.x, to.x, m), y: lerp(from.y, to.y, m) };
}
