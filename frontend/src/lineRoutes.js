// Stops of a route in travel order (the API sends a position for each stop).
export function orderedStops(route) {
  return [...(route?.stops ?? [])].sort((a, b) => a.position - b.position);
}

// The route to show: the one named in the URL (?smer=<route id>) if the line has it, else the first.
export function pickRoute(routes, requestedId) {
  if (!routes?.length) return null;
  return routes.find((route) => String(route.id) === String(requestedId)) ?? routes[0];
}
