import { orderedStops } from "./lineRoutes.js";

export function lineHref(line) {
  return `/linky/${line.id}`;
}

// Keep a fixed projection across edits. Grow the canvas instead of rescaling
// the whole network when a new stop appears outside the original campus.
function project(stop) {
  if (!Number.isFinite(stop?.x) || !Number.isFinite(stop?.y)) return null;
  return { x: Math.round(54 + 8.9 * stop.x), y: Math.round(10 + 5.2 * stop.y) };
}

const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

function freePosition(origin, placed) {
  for (let ring = 0; ; ring++) {
    const count = Math.max(1, ring * 8);
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count;
      const point = {
        x: origin.x + Math.round(20 * ring * Math.cos(angle)),
        y: origin.y + Math.round(20 * ring * Math.sin(angle)),
      };
      if (placed.every((other) => distance(other, point) >= 38)) return point;
    }
  }
}

// Interpolate missing coordinates between neighbours on a route.
function fillGaps(track) {
  for (let i = 0; i < track.length; i++) {
    if (track[i].origin) continue;
    const before = track[i - 1]?.origin;
    const next = track.findIndex((s, j) => j > i && s.origin);
    const after = track[next]?.origin;
    if (before && after) {
      const n = next - i + 1;
      track[i].origin = { x: before.x + (after.x - before.x) / n, y: before.y + (after.y - before.y) / n };
    } else if (before) {
      track[i].origin = { x: before.x + 95, y: before.y };
    } else if (after) {
      track[i].origin = { x: after.x - 95 * (next - i), y: after.y };
    }
  }
}

function wrap(name, measure) {
  const lines = [];
  let text = "";
  for (const word of name.split(/\s+/)) {
    if (text && measure(text + " " + word) > 176) {
      lines.push(text);
      text = "";
    }
    for (const char of (text ? " " : "") + word) {
      if (text && measure(text + char) > 176) {
        lines.push(text);
        text = "";
      }
      text += char;
    }
  }
  return [...lines, text];
}

function intersects(box, [a, b]) {
  let start = 0;
  let end = 1;
  for (const axis of ["x", "y"]) {
    const delta = b[axis] - a[axis];
    const offset = box[axis] - a[axis];
    const radius = (axis === "x" ? box.w : box.h) + 8;
    if (!delta) {
      if (Math.abs(offset) > radius) return false;
      continue;
    }
    start = Math.max(start, offset / delta - radius / Math.abs(delta));
    end = Math.min(end, offset / delta + radius / Math.abs(delta));
  }
  return start <= end;
}

function overlaps(a, b) {
  return Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;
}

function placeLabel(stop, obstacles, edges, measure) {
  const lines = wrap(stop.name, measure);
  const w = Math.ceil(Math.max(...lines.map(measure)) / 2) + 6;
  const h = lines.length * 9.5 + 4;
  const gap = stop.isTransfer ? 19 : 13;
  const directions = [
    [1, 0],
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ];
  let fallback;
  for (let offset = 0; ; offset += 14) {
    for (const [dx, dy] of directions) {
      const box = {
        lines,
        w,
        h,
        leader: offset > 14,
        x: stop.x + dx * (w + gap + offset),
        y: stop.y + dy * (h + gap + offset),
      };
      if (obstacles.some((other) => overlaps(box, other))) continue;
      if (edges.some((edge) => intersects(box, edge))) continue;
      if (box.x - w >= 8 && box.x + w <= 992 && box.y - h >= 8 && box.y + h <= 582) return box;
      fallback ??= box;
    }
    if (fallback) return fallback;
  }
}

export function buildSchema(lines, stops = [], measure = (s) => [...s].length * 9) {
  const byId = new Map(stops.map((s) => [s.id, s]));
  const nodes = new Map();
  const tracks = [];
  for (const line of lines) {
    const seen = new Set();
    for (const route of line.routes ?? []) {
      const ordered = orderedStops(route);
      const ids = ordered.map((s) => s.id);
      if (!ids.length || seen.has(ids.join(","))) continue;
      seen.add(ids.join(","));
      seen.add(ids.reverse().join(","));
      const points = ordered.map((s) => {
        const stop = byId.get(s.id) ?? s;
        if (!nodes.has(s.id))
          nodes.set(s.id, {
            id: s.id,
            name: s.name,
            origin: project(stop),
            isOnRequest: stop.is_on_request === true,
            lines: [],
          });
        const node = nodes.get(s.id);
        if (!node.lines.includes(line)) node.lines.push(line);
        return node;
      });
      tracks.push({ line, points });
    }
  }
  for (const { points } of tracks) fillGaps(points);
  let missing = 0;
  for (const { points } of tracks) {
    if (points.every((s) => !s.origin)) {
      points[0].origin = { x: 65, y: 70 + 95 * missing++ };
    }
    fillGaps(points);
  }
  const placed = [];
  for (const node of [...nodes.values()].sort((a, b) => a.id - b.id)) {
    Object.assign(node, freePosition(node.origin, placed));
    node.isTransfer = node.lines.length > 1;
    placed.push(node);
  }

  // Draw each shared segment once per line, with parallel strokes where
  // multiple services follow the same pair of stops.
  const segments = new Map();
  const routes = new Map();
  for (const { line, points } of tracks) {
    if (!routes.has(line)) routes.set(line, { line, d: "", length: 0, stopNames: [] });
    routes.get(line).stopNames.push(...points.map((s) => s.name));
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]].sort((u, v) => u.id - v.id);
      if (a === b) continue;
      const key = `${a.id}:${b.id}`;
      if (!segments.has(key)) segments.set(key, { a, b, services: new Set() });
      segments.get(key).services.add(line);
    }
  }
  const edges = [];
  for (const { a, b, services } of segments.values()) {
    const len = distance(a, b);
    [...services].forEach((line, i) => {
      const route = routes.get(line);
      const offset = (i - (services.size - 1) / 2) * 13;
      const dx = ((a.y - b.y) * offset) / len;
      const dy = ((b.x - a.x) * offset) / len;
      const path = offset
        ? [
            a,
            ...[0.2, 0.8].map((t) => ({
              x: a.x + (b.x - a.x) * t + dx,
              y: a.y + (b.y - a.y) * t + dy,
            })),
            b,
          ]
        : [a, b];
      route.d += path.map((p, j) => `${j ? "L" : "M"}${p.x},${p.y}`).join(" ");
      for (let j = 1; j < path.length; j++) {
        edges.push([path[j - 1], path[j]]);
        route.length += distance(path[j - 1], path[j]);
      }
    });
  }
  const obstacles = placed.map(({ x, y, isTransfer }) => {
    const radius = isTransfer ? 18 : 12;
    return { x, y, w: radius, h: radius };
  });
  for (const stop of placed) {
    stop.label = placeLabel(stop, obstacles, edges, measure);
    obstacles.push(stop.label);
  }
  const left = Math.min(0, ...obstacles.map((b) => b.x - b.w - 8));
  const top = Math.min(0, ...obstacles.map((b) => b.y - b.h - 8));
  const width = Math.max(1000, ...obstacles.map((b) => b.x + b.w + 8)) - left;
  const height = Math.max(590, ...obstacles.map((b) => b.y + b.h + 8)) - top;
  return { routes: [...routes.values()], stops: placed, left, top, width, height };
}
