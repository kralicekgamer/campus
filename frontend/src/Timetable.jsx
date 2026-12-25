import { pragueNow } from "./connectionTime";
import { departureWindow } from "./departures";
import { minutes, boardingIndex, estimate } from "./tripProgress";
import { useEffect, useState } from "react";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import { timetable } from "./api";

const clock = new Intl.DateTimeFormat("cs-CZ", {
  timeZone: "Europe/Prague",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function localMinutes() {
  const date = new Date();
  return minutes(clock.format(date)) + date.getSeconds() / 60;
}

function useSchedule(path) {
  const [data, setData] = useState();
  const [error, setError] = useState("");
  const [now, setNow] = useState(localMinutes);
  useEffect(() => {
    let closed = false;
    timetable(path)
      .then((value) => !closed && setData(value))
      .catch((e) => !closed && setError(e.message));
    const timer = setInterval(() => setNow(localMinutes()), 5000);
    return () => {
      closed = true;
      clearInterval(timer);
    };
  }, [path]);
  return {
    data,
    now,
    status: !data && (
      <p className="notice" role="status">
        {error || "Načítám jízdní řád…"}
      </p>
    ),
  };
}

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
    <section className="board">
      <h2>Odjezdy ze zastávky</h2>
      {status || (!shown.length && <p>Nejsou naplánované žádné spoje.</p>)}
      {data?.length > before && (
        <button className="earlier" onClick={() => setBefore((n) => n + 6)}>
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
      {more && <button onClick={() => setAfter((n) => n + 6)}>↓ Další odjezdy</button>}
      {!!shown.length && (
        <small className="journey-estimate">Časy a stání v zastávce podle jízdního řádu.</small>
      )}
    </section>
  );
}

export function TripPage({ id }) {
  const { data: trip, now, status } = useSchedule("trips/" + id);
  if (!trip) return <Layout>{status}</Layout>;
  return <TripDetails trip={trip} now={now} search={window.location.search} />;
}

export function TripDetails({ trip, now, search }) {
  const [expanded, setExpanded] = useState(false);
  const { stops, id } = trip;
  const params = new URLSearchParams(search);
  const boarding = boardingIndex(stops, params);
  const back = params.get("navrat");
  const fromSearch = back?.startsWith("/spojeni?");
  const serviceDate = params.get("datum");
  const day = serviceDate ? (Date.parse(pragueNow().date) - Date.parse(serviceDate)) / 86400000 : 0;
  const expectedDay = now < minutes(stops[0].departure_time) ? 1 : 0;
  const originStop = stops[boarding]?.stop;
  const progress = !serviceDate || day === expectedDay ? estimate(stops, now) : null;
  const first = boarding < 0 ? (progress?.index ?? 0) : boarding;
  const visibleFrom = expanded ? 0 : first;
  return (
    <Layout>
      <a
        className="back-link"
        href={fromSearch ? back : originStop ? `/stops/${originStop.id}` : `/linky/${trip.line.id}?smer=${trip.route_id}`}
      >
        ← {fromSearch ? "Zpět na spojení" : originStop ? originStop.name : `Linka ${trip.line.number}`}
      </a>
      <header className="line-detail__header trip-header">
        <LineBadge large line={trip.line} />
        <div>
          <h1 className="page-title">Směr {trip.destination.name}</h1>
          <p className="eyebrow">Spoj {id}</p>
        </div>
      </header>
      <section className="board journey" style={{ "--line-color": trip.line.color }}>
        {first > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="trip-stops"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Skrýt předchozí zastávky" : "Zobrazit předchozí zastávky"} ({first})
          </button>
        )}
        <div className="journey-grid journey-head">
          <span>Zastávka</span>
          <span>Příjezd</span>
          <span>Odjezd</span>
        </div>
        <ol id="trip-stops">
          {stops.map((s, i) => {
            if (i < visibleFrom) return null;
            return (
              <li key={s.stop_order} className={i === boarding ? "boarding" : ""}>
                <a className="journey-grid" href={`/stops/${s.stop.id}`}>
                  <span>{s.stop.name}</span>
                  <time>
                    {s.arrival_time}
                    {s.arrival_day_offset > 0 && " ⁺¹"}
                  </time>
                  <time>
                    {s.departure_time}
                    {s.departure_day_offset > 0 && " ⁺¹"}
                  </time>
                </a>
                {progress?.index === i && (
                  <span
                    aria-hidden="true"
                    className="journey-marker"
                    style={progress.fraction ? { top: 50 + progress.fraction * 100 + "%" } : undefined}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="white">
                      <path
                        fillRule="evenodd"
                        d="M4 5Q4 2 12 2T20 5V18H18V21H15V18H9V21H6V18H4ZM7 6V12H17V6ZM7 14V16H9V14ZM15 14V16H17V14Z"
                      />
                    </svg>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {progress && progress.index >= visibleFrom && (
          <small className="journey-estimate">Poloha autobusu je odhad podle jízdního řádu.</small>
        )}
        {trip.stops.at(-1).arrival_day_offset > 0 && <p>⁺¹ Následující den</p>}
      </section>
    </Layout>
  );
}
