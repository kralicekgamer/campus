import { useEffect, useMemo, useState } from "react";
import { timetable } from "../api";
import { textColorFor } from "../lineStyle";
import { sections, position } from "./travel";

function track(trip, network, transform) {
  for (const route of network.routes) {
    if (route.id !== trip.line_id || route.stops.length !== trip.stops.length) continue;
    const matches = (ids) => ids.every((id, i) => id === trip.stops[i].id);
    const paths = sections(route, network.data, transform);
    if (matches(route.stops)) return { route, paths };
    if (matches([...route.stops].reverse()))
      return { route, paths: [...paths].reverse().map((p) => [...p].reverse()) };
  }
}

export default function Vehicles({ network, transform, onError }) {
  const [snapshot, setSnapshot] = useState();
  const [now, setNow] = useState(0);
  useEffect(() => {
    let closed = false,
      busy = false;
    async function update() {
      if (busy) return;
      busy = true;
      try {
        const data = await timetable("vehicles/active");
        if (!closed) {
          setSnapshot({ ...data, received: performance.now() });
          onError(false);
        }
      } catch {
        if (!closed) {
          setSnapshot(null);
          onError(true);
        }
      } finally {
        busy = false;
      }
    }
    update();
    const timer = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      closed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [onError]);
  useEffect(() => {
    if (!snapshot) return;
    let frame;
    function tick() {
      setNow(snapshot.server_time + performance.now() - snapshot.received);
      frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [snapshot]);
  const vehicles = useMemo(
    () =>
      snapshot?.vehicles.map((v) => ({
        ...v,
        outbound: track(v.current, network, transform),
        following: track(v.next, network, transform),
      })) ?? [],
    [snapshot, network, transform],
  );
  const placed = [];
  return vehicles.map((v) => {
    const end = v.current.stops.at(-1);
    const done = now >= end.arrival;
    if (done && (v.next.stops[0].departure - end.arrival > 3600000 || v.next.stops[0].id !== end.id))
      return null;
    const trip = done ? v.next : v.current;
    const path = done ? v.following : v.outbound;
    const point = path && position(trip, path.paths, now);
    if (!point) return null;
    let [x, y, angle] = point;
    while (placed.some(([a, b]) => Math.hypot(a - x, b - y) < 0.83)) y -= 0.85;
    placed.push([x, y]);
    const { color, number } = path.route;
    const label = v.code + " → " + trip.destination;
    return (
      <a
        key={v.code}
        href={`/spoje/${trip.id}`}
        aria-label={label}
        className="map-bus"
        transform={`translate(${x} ${y})`}
      >
        <title>{label}</title>
        <path d="M.26,-.21 L.62,0 .26,.21Z" transform={`rotate(${angle})`} fill="#122842" />
        <circle r=".39" fill={color} stroke="white" strokeWidth=".065" />
        <text textAnchor="middle" y=".145" fontSize=".44" fontWeight="800" fill={textColorFor(color)}>
          {number}
        </text>
      </a>
    );
  });
}
