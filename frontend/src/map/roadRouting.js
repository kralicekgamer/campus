// Finds routes for legacy maps and formats stored geometry for the lines layer.
const EPS = 1e-8;
const NODE_PRECISION = 10000;

const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const point = ([x, y]) => ({ x, y });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const keyOf = (p) => `${Math.round(p.x * NODE_PRECISION)},${Math.round(p.y * NODE_PRECISION)}`;

function projection(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared
    ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared))
    : 0;
  const projected = { x: a.x + dx * t, y: a.y + dy * t };
  return { t, point: projected, distance: distance(p, projected) };
}

function addCut(segment, t, p) {
  if (t >= -EPS && t <= 1 + EPS) segment.cuts.push({ t: Math.max(0, Math.min(1, t)), p });
}

function intersectSegments(first, second) {
  const r = { x: first.b.x - first.a.x, y: first.b.y - first.a.y };
  const s = { x: second.b.x - second.a.x, y: second.b.y - second.a.y };
  const denominator = cross(r, s);
  if (Math.abs(denominator) < EPS) return null;
  const offset = { x: second.a.x - first.a.x, y: second.a.y - first.a.y };
  const t = cross(offset, s) / denominator;
  const u = cross(offset, r) / denominator;
  if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) return null;
  return {
    t,
    u,
    point: { x: first.a.x + r.x * t, y: first.a.y + r.y * t },
  };
}

function roadSegments(roads) {
  return roads.flatMap((road) =>
    road.points
      .slice(1)
      .map((coords, index) => {
        const a = point(road.points[index]);
        const b = point(coords);
        return {
          a,
          b,
          cuts: [
            { t: 0, p: a },
            { t: 1, p: b },
          ],
        };
      })
      .filter((segment) => distance(segment.a, segment.b) > EPS),
  );
}

function buildGraph(map) {
  const segments = roadSegments(map.roads ?? []);
  // Split crossing streets into shared graph nodes so a route can turn at junctions.
  for (let i = 0; i < segments.length; i += 1) {
    const a = segments[i];
    const minAx = Math.min(a.a.x, a.b.x),
      maxAx = Math.max(a.a.x, a.b.x);
    const minAy = Math.min(a.a.y, a.b.y),
      maxAy = Math.max(a.a.y, a.b.y);
    for (let j = i + 1; j < segments.length; j += 1) {
      const b = segments[j];
      if (
        Math.max(b.a.x, b.b.x) < minAx - EPS ||
        Math.min(b.a.x, b.b.x) > maxAx + EPS ||
        Math.max(b.a.y, b.b.y) < minAy - EPS ||
        Math.min(b.a.y, b.b.y) > maxAy + EPS
      )
        continue;
      const intersection = intersectSegments(a, b);
      if (!intersection) continue;
      addCut(a, intersection.t, intersection.point);
      addCut(b, intersection.u, intersection.point);
    }
  }

  const stops = map.stops ?? [];
  const transform = map.stopTransform ?? { scale: 1, offset: { x: 0, y: 0 } };
  const stopPoints = new Map(
    stops.map((stop) => [
      String(stop.id),
      {
        x: stop.x * transform.scale + transform.offset.x,
        y: stop.y * transform.scale + transform.offset.y,
      },
    ]),
  );
  const stopCuts = new Map();
  for (const [id, stopPoint] of stopPoints) {
    let best = null;
    for (const segment of segments) {
      const projected = projection(stopPoint, segment.a, segment.b);
      if (!best || projected.distance < best.distance) best = { segment, ...projected };
    }
    if (!best) continue;
    addCut(best.segment, best.t, best.point);
    stopCuts.set(id, best.point);
  }

  const adjacency = new Map();
  const addNode = (key, p) => {
    if (!adjacency.has(key)) adjacency.set(key, { point: p, edges: [] });
  };
  for (const segment of segments) {
    segment.cuts.sort((a, b) => a.t - b.t);
    const cuts = [];
    for (const cut of segment.cuts) {
      if (!cuts.length || Math.abs(cut.t - cuts.at(-1).t) > EPS) cuts.push(cut);
      else if (keyOf(cut.p) === keyOf(cuts.at(-1).p)) continue;
    }
    for (let i = 1; i < cuts.length; i += 1) {
      const from = keyOf(cuts[i - 1].p);
      const to = keyOf(cuts[i].p);
      if (from === to) continue;
      const cost = distance(cuts[i - 1].p, cuts[i].p);
      addNode(from, cuts[i - 1].p);
      addNode(to, cuts[i].p);
      adjacency.get(from).edges.push({ to, cost });
      adjacency.get(to).edges.push({ to: from, cost });
    }
  }
  const stopNodes = new Map([...stopCuts].map(([id, p]) => [id, keyOf(p)]));
  return { adjacency, stopNodes };
}

function shortestPath(adjacency, start, end) {
  if (!start || !end || !adjacency.has(start) || !adjacency.has(end)) return [];
  const distances = new Map([[start, 0]]);
  const previous = new Map();
  const queue = [{ key: start, distance: 0 }];
  while (queue.length) {
    queue.sort((a, b) => b.distance - a.distance);
    const current = queue.pop();
    if (current.distance !== distances.get(current.key)) continue;
    if (current.key === end) break;
    for (const edge of adjacency.get(current.key).edges) {
      const nextDistance = current.distance + edge.cost;
      if (nextDistance >= (distances.get(edge.to) ?? Infinity)) continue;
      distances.set(edge.to, nextDistance);
      previous.set(edge.to, current.key);
      queue.push({ key: edge.to, distance: nextDistance });
    }
  }
  if (!distances.has(end)) return [];
  const path = [end];
  while (path[0] !== start) path.unshift(previous.get(path[0]));
  return path.map((key) => adjacency.get(key).point);
}

export function shortestRoadPath(map, startStopId, endStopId) {
  const { adjacency, stopNodes } = buildGraph(map);
  return shortestPath(adjacency, stopNodes.get(String(startStopId)), stopNodes.get(String(endStopId)));
}

export function buildLineRoutes(map) {
  let graph;
  return (map.lines ?? []).flatMap((line) => {
    if (line.points !== undefined) {
      if (line.points.length < 2) return [];
      const path = line.points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
      return [{ ...line, path }];
    }
    const stopIds = line.stops ?? [];
    if (stopIds.length < 2) return [];
    graph ??= buildGraph(map);
    const sections = [];
    const segments = [];
    for (let i = 1; i < stopIds.length; i += 1) {
      const section = shortestPath(
        graph.adjacency,
        graph.stopNodes.get(String(stopIds[i - 1])),
        graph.stopNodes.get(String(stopIds[i])),
      );
      segments.push(section.map((p) => [p.x, p.y]));
      if (section.length < 2) continue;
      sections.push(
        section.map((p, index) => `${index ? "L" : "M"}${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(" "),
      );
    }
    if (!sections.length) return [];
    return [
      {
        ...line,
        sections: segments,
        path: sections.join(" "),
      },
    ];
  });
}
