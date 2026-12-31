import "./timetable/timetable.css";
import { useState } from "react";
import { pragueNow } from "./connectionTime";
import { minutes, boardingIndex, estimate } from "./tripProgress";
import Layout from "./Layout";
import ErrorPage from "./shared/ErrorPage";
import { NotFoundError } from "./api";
import { returnToResults } from "./connections/returnToResults";
import LineBadge from "./LineBadge";
import useSchedule from "./timetable/useSchedule";

function searchLink(params) {
  const back = params.get("navrat");
  return back?.startsWith("/spojeni?") ? back : null;
}

export function TripPage({ id }) {
  const { data: trip, now, status, error } = useSchedule("trips/" + id);
  if (error) {
    const params = new URLSearchParams(window.location.search);
    const back = searchLink(params);
    const stop = params.get("zastavka");
    const fromStop = stop && /^\d+$/.test(stop);
    return (
      <ErrorPage
        error={error}
        title={error instanceof NotFoundError ? error.message : "Spoj se nepodařilo načíst"}
        href={back || (fromStop ? "/stops/" + stop : "/spojeni")}
        onReturn={back ? returnToResults : undefined}
        label={back ? "Zpět na spojení" : fromStop ? "Zpět na zastávku" : "Vyhledat spojení"}
      />
    );
  }
  if (!trip) return <Layout>{status}</Layout>;
  return <TripDetails trip={trip} now={now} search={window.location.search} />;
}

export function TripDetails({ trip, now, search }) {
  const [expanded, setExpanded] = useState(false);
  const { stops, id } = trip;
  const params = new URLSearchParams(search);
  const boarding = boardingIndex(stops, params);
  const back = searchLink(params);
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
        onClick={back ? returnToResults : undefined}
        href={
          back
            ? back
            : originStop
              ? `/stops/${originStop.id}`
              : `/linky/${trip.line.id}?smer=${trip.route_id}`
        }
      >
        ← {back ? "Zpět na spojení" : originStop ? originStop.name : `Linka ${trip.line.number}`}
      </a>
      <header className="line-detail__header trip-header" style={{ "--line-color": trip.line.color }}>
        <LineBadge large line={trip.line} />
        <div>
          <h1 className="page-title">Směr {trip.destination.name}</h1>
          <p className="eyebrow">Spoj {id}</p>
        </div>
      </header>
      <section className="board journey surface" style={{ "--line-color": trip.line.color }}>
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
