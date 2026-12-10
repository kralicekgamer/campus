// Builds the network schematic on /linky from API data:
// lines + colours from GET /v1/lines, stop order from GET /v1/lines/{id} (routes[].stops),
// transfer points from the routes: a stop served by two or more lines (GET /v1/stops does not
// send is_transfer today; if it ever does, that flag wins).
// Only the drawing position of each stop is presentation: SCHEMATIC_POSITIONS was traced from
// the official network map. A stop without a schematic position falls back to its API x/y.

export const VIEW_BOX = { width: 1000, height: 590 };

// Stop id -> [x, y, label side] in the 1000x590 viewBox. Vertical spacing is the traced
// map compressed to 83 % so the schematic fits a laptop screen; x is unchanged.
export const SCHEMATIC_POSITIONS = {
  1: [67, 214, "belowleft"],
  2: [428, 83, "right"],
  3: [556, 164, "right"],
  4: [727, 291, "aboveright"],
  5: [904, 307, "below"],
  6: [428, 26, "right"],
  7: [428, 204, "right"],
  8: [428, 323, "right"],
  9: [428, 425, "right"],
  10: [428, 489, "right"],
  11: [428, 560, "right"],
  12: [61, 401, "belowleft"],
  13: [243, 355, "above"],
  14: [581, 385, "right"],
  15: [875, 395, "below"],
};

// API x/y are campus map coordinates (roughly 0-100 wide, 0-110 tall).
function fallbackPosition(stop) {
  if (typeof stop?.x !== "number" || typeof stop?.y !== "number") return null;
  const x = 40 + Math.min(Math.max(stop.x, 0), 100) * 9.2;
  const y = 20 + Math.min(Math.max(stop.y, 0), 110) * 5;
  return [Math.round(x), Math.round(y), "right"];
}

// The route drawn for a line: the outbound one (first route), stops sorted by position.
export function routeStops(lineDetail) {
  const route = lineDetail?.routes?.[0];
  if (!route?.stops) return [];
  return [...route.stops].sort((a, b) => a.position - b.position);
}

export function lineHref(line) {
  return `/linky/${line.id}`;
}

function distance([x1, y1], [x2, y2]) {
  return Math.hypot(x2 - x1, y2 - y1);
}

// lineDetails: array of GET /v1/lines/{id} responses; stops: GET /v1/stops (may be empty).
export function buildSchema(lineDetails, stops = []) {
  const stopById = new Map(stops.map((s) => [s.id, s]));
  const positionOf = (id) => SCHEMATIC_POSITIONS[id] ?? fallbackPosition(stopById.get(id));

  const routes = [];
  const stopMap = new Map();
  for (const line of lineDetails) {
    const ordered = routeStops(line).filter((s) => positionOf(s.id));
    if (ordered.length < 2) continue;
    const points = ordered.map((s) => positionOf(s.id).slice(0, 2));
    let length = 0;
    for (let i = 1; i < points.length; i += 1) length += distance(points[i - 1], points[i]);
    routes.push({
      line,
      d: points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" "),
      length: Math.ceil(length),
      stopNames: ordered.map((s) => s.name),
    });
    for (const s of ordered) {
      if (!stopMap.has(s.id)) {
        const [x, y, side] = positionOf(s.id);
        stopMap.set(s.id, { id: s.id, name: s.name, x, y, side, lines: [] });
      }
      const entry = stopMap.get(s.id);
      if (!entry.lines.some((l) => l.id === line.id)) entry.lines.push(line);
    }
  }

  const schemaStops = [...stopMap.values()].map((s) => {
    const apiStop = stopById.get(s.id);
    const isTransfer = typeof apiStop?.is_transfer === "boolean" ? apiStop.is_transfer : s.lines.length > 1;
    return { ...s, isTransfer };
  });

  return { routes, stops: schemaStops };
}

const LABEL_SIDES = {
  right: (x, y, off) => [x + off, y + 6, "start"],
  left: (x, y, off) => [x - off, y + 6, "end"],
  above: (x, y, off) => [x, y - off, "middle"],
  below: (x, y, off) => [x, y + off + 14, "middle"],
  belowleft: (x, y, off) => [x - 6, y + off + 16, "middle"],
  aboveright: (x, y, off) => [x + 8, y - off - 2, "start"],
};

export function labelPosition(stop) {
  const off = stop.isTransfer ? 26 : 18;
  return (LABEL_SIDES[stop.side] ?? LABEL_SIDES.right)(stop.x, stop.y, off);
}
