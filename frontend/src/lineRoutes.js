// Stops of a route in travel order (the API sends a position for each stop).
export function orderedStops(route) {
  return [...(route?.stops ?? [])].sort((a, b) => a.position - b.position);
}

// The route to show: the one named in the URL (?smer=<route id>) if the line has it, else the first.
export function pickRoute(routes, requestedId) {
  if (!routes?.length) return null;
  return routes.find((route) => String(route.id) === String(requestedId)) ?? routes[0];
}

// The route the ↔ button switches to: the next one of the line, wrapping around.
export function nextRouteId(routes, currentId) {
  if (!routes?.length) return null;
  const index = routes.findIndex((route) => String(route.id) === String(currentId));
  return routes[(index + 1) % routes.length].id;
}

// Every stop id on any route of the line, once.
export function routeStopIds(routes) {
  return [...new Set((routes ?? []).flatMap((route) => (route.stops ?? []).map((stop) => stop.id)))];
}

// Transfers at a stop: the other lines serving it (from GET /v1/stops/{id}/lines), ordered by number.
export function transferLines(stopLines, currentLineId) {
  return (stopLines ?? [])
    .filter((line) => String(line.id) !== String(currentLineId))
    .sort((a, b) => String(a.number).localeCompare(String(b.number), "cs", { numeric: true }));
}
