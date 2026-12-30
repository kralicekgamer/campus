import { useEffect, useState } from "react";
import { dateLabel } from "../connectionTime";
import LineBadge from "../LineBadge";

export function ConnectionCard({ result, query, index, expanded }) {
  const { legs, duration, departure_day_offset: day } = result;
  const [open, setOpen] = useState(expanded);
  const canExpand = legs.some((leg) => leg.stops.length > 2);
  const id = "cesta-" + index;
  const back = "/spojeni?" + new URLSearchParams(query) + "#" + id;
  useEffect(() => {
    if (expanded) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [expanded, id]);

  const heading = (
    <>
      <strong>{result.departure_time}</strong>
      <span>{dateLabel(query.date, day)}</span>
      <span className="connection-duration">
        Celkový čas <b>{duration} min</b>
      </span>
    </>
  );
  const toggle = () => setOpen((value) => !value);

  return (
    <article className="connection-card surface" id={id}>
      {canExpand ? (
        <button
          type="button"
          className="connection-times"
          aria-expanded={open}
          aria-controls={id + "-legs"}
          onClick={toggle}
        >
          {heading}
        </button>
      ) : (
        <div className="connection-times">{heading}</div>
      )}
      <div id={id + "-legs"}>
        {legs.map((leg, i) => {
          const first = leg.stops[0];
          const params = new URLSearchParams({
            zastavka: first.id,
            odjezd: first.departure_time,
            datum: leg.service_date,
            navrat: back,
          });
          return (
            <section key={i} style={{ "--route": leg.line.color }}>
              {i > 0 && <p className="transfer-wait">Přestup · čekání {leg.wait} min</p>}
              <header>
                <LineBadge line={leg.line} />
                <span>Směr {leg.destination.name}</span>
                <a href={`/spoje/${leg.trip_id}?${params}`}>Detail spoje →</a>
              </header>
              <ol>
                {leg.stops.map((stop, j) => {
                  if (!open && j > 0 && j < leg.stops.length - 1) return null;
                  const field = j === leg.stops.length - 1 ? "arrival" : "departure";
                  const offset = stop[field + "_day_offset"] - day;
                  return (
                    <li key={stop.stop_order}>
                      <time>
                        {stop[field + "_time"]}
                        {offset > 0 && <sup>+{offset}</sup>}
                      </time>
                      <a href={"/stops/" + stop.id}>{stop.name}</a>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
      {canExpand && (
        <button
          type="button"
          className="connection-expand"
          aria-expanded={open}
          aria-controls={id + "-legs"}
          onClick={toggle}
        >
          {open ? "Skrýt mezizastávky" : "Detaily spojení"}
        </button>
      )}
    </article>
  );
}
