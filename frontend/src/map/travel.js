const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Split the drawn polyline at successive occurrences, including repeated stops.
export function sections(route, stops, { scale, offset }) {
  if (route.sections) return route.sections;
  const points = route.points;
  let cursor = -1;
  const indexes = route.stops.map((id) => {
    const stop = stops.find((s) => s.id === id);
    if (stop?.x == null || stop.y == null) return -1;
    const target = [stop.x * scale + offset.x, stop.y * scale + offset.y];
    const index = points.findIndex((p, i) => i > cursor && distance(p, target) < 0.001);
    if (index >= 0) cursor = index;
    return index;
  });
  return indexes
    .slice(1)
    .map((end, i) => (indexes[i] < 0 || end < 0 ? [] : points.slice(indexes[i], end + 1)));
}

export function interpolate(points, fraction) {
  if (!points || points.length < 2) return null;
  let remaining = points.slice(1).reduce((sum, p, i) => sum + distance(points[i], p), 0) * fraction;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      len = distance(a, b);
    if (len && (remaining <= len || i === points.length - 1)) {
      const t = Math.max(0, Math.min(1, remaining / len));
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      ];
    }
    remaining -= len;
  }
  return null;
}

export function position(trip, paths, now) {
  const { stops } = trip;
  const index = stops.findIndex((s) => s.arrival > now);
  if (index === 0) return interpolate(paths[0], 0);
  if (index < 0) return interpolate(paths.at(-1), 1);
  const from = stops[index - 1].departure;
  return interpolate(paths[index - 1], (now - from) / (stops[index].arrival - from));
}
