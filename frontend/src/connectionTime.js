// Civil time, independent of the browser's timezone.
export function pragueNow(now = new Date()) {
  const options = {
    timeZone: "Europe/Prague",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  };
  const parts = new Intl.DateTimeFormat("en-GB", options).formatToParts(now);
  const { year, month, day, hour, minute } = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

export function shiftTime({ date, time }, minutes) {
  const value = new Date(`${date}T${time}:00Z`);
  value.setUTCMinutes(value.getUTCMinutes() + minutes);
  const iso = value.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function dateLabel(date, offset) {
  const value = new Date(date + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + offset);
  const weekday = value.toLocaleDateString("cs-CZ", { timeZone: "UTC", weekday: "short" });
  return `${value.getUTCDate()}. ${value.getUTCMonth() + 1}. ${weekday}`;
}

export function displayDate(date) {
  return date.split("-").reverse().join(". ");
}

export function validDeparture({ date, time }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return false;
  const value = new Date(date + "T00:00:00Z");
  return !isNaN(value) && value.getUTCFullYear() > 0 && value.toISOString().startsWith(date);
}
