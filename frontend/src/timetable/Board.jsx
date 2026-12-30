import "./timetable.css";
import { useEffect, useState } from "react";
import { departureWindow } from "../departures";
import { timetable } from "../api";
import LineBadge from "../LineBadge";
import Notice from "../shared/Notice";
import useSchedule, { clock } from "./useSchedule";

export function Board({ stopId }) {
  const { data, now, status } = useSchedule(`stops/${stopId}/departures`);
  const [before, setBefore] = useState(0);
  const [after, setAfter] = useState(6);
  const [waiting, setWaiting] = useState(new Map());
  useEffect(() => {
    let closed = false;
    async function update() {
      try {
        const { vehicles } = await timetable("vehicles/active");
        if (!closed)
          setWaiting(
            new Map(
              vehicles
                .filter((v) => v.state === "layover" && v.next.stops[0].id === Number(stopId))
                .map((v) => [v.next.id, clock.format(v.next.stops[0].departure)]),
            ),
          );
      } catch {
        if (!closed) setWaiting(new Map());
      }
    }
    update();
    const timer = setInterval(update, 30000);
    return () => {
      closed = true;
      clearInterval(timer);
    };
  }, [stopId]);
  const { shown, more } = departureWindow(data ?? [], now, before, after, waiting);
  return (
    <section className="board surface">
      <h2>Odjezdy ze zastávky</h2>
      {status || (!shown.length && <Notice>Nejsou naplánované žádné spoje.</Notice>)}
      {data?.length > before && (
        <button className="more-button earlier" onClick={() => setBefore((n) => n + 6)}>
          ↑ Předchozí odjezdy
        </button>
      )}
      {shown.map((t, i) => (
        <a
          className={t.here ? "ride at-stop" : "ride"}
          key={t.trip_id + "-" + i}
          href={`/spoje/${t.trip_id}?zastavka=${stopId}&odjezd=${t.departure_time}`}
        >
          <strong>
            {t.departure_time}
            {t.day !== 0 && <small>{t.day < 0 ? "Včera" : "Zítra"}</small>}
          </strong>
          <LineBadge line={t.line} />
          <span>{t.destination.name}</span>
          <b>{t.here ? "V zastávce" : t.wait < 0 ? "Odjel" : `za ${t.wait} min`} ›</b>
        </a>
      ))}
      {more && (
        <button className="more-button" onClick={() => setAfter((n) => n + 6)}>
          ↓ Další odjezdy
        </button>
      )}
      {!!shown.length && (
        <small className="journey-estimate">Časy a stání v zastávce podle jízdního řádu.</small>
      )}
    </section>
  );
}
