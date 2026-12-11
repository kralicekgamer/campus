import { orderedStops } from "../lineRoutes.js";
import { buildLineRoutes } from "./roadRouting.js";

// Keep the drawn road geometry only while the ordered stops and their locations match.
export function liveNetwork(map, network) {
  const original = new Map(map.stops.map((s) => [s.id, s]));
  const stops = network.stops.map((s) => ({ ...s, lines: [] }));
  const byId = new Map(stops.map((s) => [s.id, s]));
  const located = stops.filter((s) => s.x != null && s.y != null);
  const lines = [];
  for (const line of network.lines) {
    const seen = new Set();
    for (const route of line.routes) {
      const ids = orderedStops(route).map((s) => s.id);
      for (const id of ids) {
        const stop = byId.get(id);
        if (stop && !stop.lines.includes(line.number)) stop.lines.push(line.number);
      }
      if (seen.has(ids.join(","))) continue;
      seen.add(ids.join(","));
      seen.add([...ids].reverse().join(","));
      const stored = map.lines.find((candidate) =>
        candidate.stops.length === ids.length && ids.every((id, i) => {
          const current = byId.get(id);
          const ref = original.get(id);
          return candidate.stops[i] === id && current && ref &&
            current.x === ref.x && current.y === ref.y;
        }));
      lines.push({ ...line, routeId: route.id, stops: ids, points: stored?.points });
    }
  }
  return { stops, routes: buildLineRoutes({ ...map, stops: located, lines }) };
}
