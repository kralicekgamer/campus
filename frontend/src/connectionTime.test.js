import assert from "node:assert/strict";
import test from "node:test";
import { pragueNow, shiftTime, dateLabel, validDeparture } from "./connectionTime.js";

test("Pražský čas zohledňuje zimní i letní posun", () => {
  assert.deepEqual(pragueNow(new Date("2026-06-01T22:00:00Z")), { date: "2026-06-02", time: "00:00" });
  assert.deepEqual(pragueNow(new Date("2026-12-01T22:00:00Z")), { date: "2026-12-01", time: "23:00" });
});

test("Šipky přes půlnoc mění i datum včetně začátku roku", () => {
  const when = { date: "2026-12-31", time: "23:50" };
  const next = shiftTime(when, 15);
  assert.deepEqual(next, { date: "2027-01-01", time: "00:05" });
  assert.deepEqual(shiftTime(next, -15), when);
  assert.deepEqual(shiftTime(next, -1440), { date: when.date, time: next.time });
  assert.equal(dateLabel(next.date, -1), dateLabel(when.date, 0));
});

test("Neplatné datum ani čas se do výběru nepřevezmou", () => {
  assert.ok(validDeparture({ date: "2028-02-29", time: "00:00" }));
  assert.ok(!validDeparture({ date: "2027-02-29", time: "13:10" }));
  for (const time of ["24:00", "12:60", "12:00 PM", ""]) {
    assert.ok(!validDeparture({ date: "2026-12-31", time }));
  }
});
