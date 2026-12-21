import { minutes } from "./tripProgress.js";

// One daily cycle on each side of the current minute, including overnight services.
export function departureWindow(rows, now, before, after, waiting = new Map()) {
  const minute = Math.floor(now);
  const upcoming = rows
    .map((t) => {
      const wait = (minutes(t.departure_time) - minute + 1440) % 1440;
      const dwell =
        minutes(t.departure_time) -
        minutes(t.arrival_time) +
        1440 * (t.departure_day_offset - t.arrival_day_offset);
      return {
        ...t,
        wait,
        day: Math.floor((minute + wait) / 1440),
        here: wait <= dwell || (wait <= 60 && waiting.get(t.trip_id) === t.departure_time),
      };
    })
    .sort((a, b) => a.wait - b.wait);
  const previous = before
    ? upcoming.slice(-before).map((t) => ({
        ...t,
        wait: t.wait - 1440,
        day: t.day - 1,
        here: false,
      }))
    : [];
  const visible = upcoming.filter((t, i) => i < after || t.here);
  return { shown: [...previous, ...visible], more: visible.length < upcoming.length };
}
