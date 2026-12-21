export function minutes(value) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function boardingIndex(stops, params) {
  const id = params.get("zastavka");
  const departure = params.get("odjezd");
  return stops.findIndex((s) => String(s.stop.id) === id && (!departure || s.departure_time === departure));
}

export function estimate(stops, now) {
  const start = minutes(stops[0].departure_time);
  const time = now < start ? now + 1440 : now;
  // Match the departure board throughout the displayed departure minute.
  const minute = Math.floor(time);
  const index = stops.findIndex((s) => minutes(s.departure_time) + 1440 * s.departure_day_offset >= minute);
  if (index < 0) return null;
  const next = stops[index];
  const arrival = minutes(next.arrival_time) + next.arrival_day_offset * 1440;
  if (!index || time >= arrival) return { index, fraction: 0 };
  const last = stops[index - 1];
  const departure = minutes(last.departure_time) + 1440 * last.departure_day_offset;
  return { index: index - 1, fraction: (time - departure) / (arrival - departure) };
}
