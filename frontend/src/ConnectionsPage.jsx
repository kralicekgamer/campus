import { useEffect, useRef, useState } from "react";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import { getConnections, getStops } from "./api";
import { searchStops, normalize } from "./search";
import { dateLabel, pragueNow, validDeparture } from "./connectionTime";
import DeparturePicker from "./DeparturePicker";
import "./connections.css";

function StopField({ id, label, stops, value, change }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = searchStops(stops, value.name);
  const input = useRef(null);

  function choose(stop) {
    change(stop);
    input.current.blur();
  }

  function keyDown(event) {
    if (event.key === "Escape") setOpen(false);
    if (event.key === "Enter" && open && matches[active]) {
      event.preventDefault();
      choose(matches[active]);
    }
    if (["ArrowDown", "ArrowUp"].includes(event.key) && matches.length) {
      event.preventDefault();
      const next = event.key === "ArrowDown" ? (active + 1) % matches.length
        : active <= 0 ? matches.length - 1 : active - 1;
      setOpen(true);
      setActive(next);
      document.getElementById(id + next)?.scrollIntoView({ block: "nearest" });
    }
  }

  return <div className="connection-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} ref={input} role="combobox" autoComplete="off" aria-autocomplete="list"
      aria-expanded={open} aria-controls={id + "-list"}
      aria-activedescendant={open && matches[active] ? id + active : undefined}
      value={value.name} required placeholder="Vyberte zastávku"
      onFocus={e => { e.target.select(); setOpen(true); setActive(-1); }}
      onBlur={() => setOpen(false)} onKeyDown={keyDown}
      onChange={e => { change({ name: e.target.value }); setActive(0); setOpen(true); }} />
    {open && <ul id={id + "-list"} role="listbox" aria-label={label}>
      {!matches.length && <li role="presentation">Žádná taková zastávka</li>}
      {matches.map((stop, i) => <li role="option" key={stop.id} id={id + i}
        aria-selected={i === active} onMouseDown={e => e.preventDefault()}
        onClick={() => choose(stop)}>{stop.name}</li>)}
    </ul>}
  </div>;
}

export function SearchForm({ stops, query }) {
  const selection = id => stops.find(s => String(s.id) === id) || { name: "" };
  const [from, setFrom] = useState(selection(query.from));
  const [to, setTo] = useState(selection(query.to));
  const [when, setWhen] = useState(() => validDeparture(query)
    ? { date: query.date, time: query.time } : pragueNow());
  const [live, setLive] = useState(!validDeparture(query));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setWhen(pragueNow()), 10000);
    return () => clearInterval(timer);
  }, [live]);

  function submit(e) {
    e.preventDefault();
    function resolve(value) {
      if (value.id) return value.id;
      const matches = stops.filter(s => normalize(s.name) === normalize(value.name.trim()));
      return matches.length === 1 ? matches[0].id : null;
    }
    const a = resolve(from), b = resolve(to);
    if (!a || !b) return setError("Vyberte obě zastávky ze seznamu.");
    if (a === b) return setError("Vyberte jinou cílovou zastávku.");
    window.location.assign("/spojeni?" + new URLSearchParams({ from: a, to: b, ...(live ? pragueNow() : when) }));
  }

  return <form className="connection-form" onSubmit={submit}>
    <div className="connection-pair">
      <StopField id="from" label="Odkud" stops={stops} value={from} change={setFrom} />
      <button type="button" className="swap" aria-label="Prohodit zastávky"
        onClick={() => { setFrom(to); setTo(from); }}><span>⇄</span></button>
      <StopField id="to" label="Kam" stops={stops} value={to} change={setTo} />
    </div>
    <div className="connection-options">
      <DeparturePicker when={when} live={live} onChange={(value, now = false) => {
        setWhen(value);
        setLive(now);
      }} />
      <button className="find-connections">Vyhledat spojení</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function ConnectionCard({ result, query, index, expanded }) {
  const { legs, duration, departure_day_offset: day } = result;
  const [open, setOpen] = useState(expanded);
  const canExpand = legs.some(leg => leg.stops.length > 2);
  const id = "cesta-" + index;
  const back = "/spojeni?" + new URLSearchParams(query) + "#" + id;
  useEffect(() => {
    if (expanded) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [expanded, id]);

  const heading = <>
    <strong>{result.departure_time}</strong>
    <span>{dateLabel(query.date, day)}</span>
    <span className="connection-duration">Celkový čas <b>{duration} min</b></span>
  </>;
  const toggle = () => setOpen(value => !value);

  return <article className="connection-card" id={id}>
    {canExpand ? <button type="button" className="connection-times" aria-expanded={open}
      aria-controls={id + "-legs"} onClick={toggle}>{heading}</button>
      : <div className="connection-times">{heading}</div>}
    <div id={id + "-legs"}>
      {legs.map((leg, i) => {
        const first = leg.stops[0];
        const params = new URLSearchParams({ zastavka: first.id, odjezd: first.departure_time,
          datum: leg.service_date, navrat: back });
        return <section key={i} style={{ "--route": leg.line.color }}>
          {i > 0 && <p className="transfer-wait">Přestup · čekání {leg.wait} min</p>}
          <header><LineBadge line={leg.line} /><span>Směr {leg.destination.name}</span>
            <a href={`/spoje/${leg.trip_id}?${params}`}>Detail spoje →</a>
          </header>
          <ol>{leg.stops.map((stop, j) => {
            if (!open && j > 0 && j < leg.stops.length - 1) return null;
            const field = j === leg.stops.length - 1 ? "arrival" : "departure";
            const offset = stop[field + "_day_offset"] - day;
            return <li key={stop.stop_order}>
              <time>{stop[field + "_time"]}{offset > 0 && <sup>+{offset}</sup>}</time>
              <a href={"/stops/" + stop.id}>{stop.name}</a>
            </li>;
          })}</ol>
        </section>;
      })}
    </div>
    {canExpand && <button type="button" className="connection-expand" aria-expanded={open}
      aria-controls={id + "-legs"} onClick={toggle}>
      {open ? "Skrýt mezizastávky" : "Detaily spojení"}
    </button>}
  </article>;
}

function Results({ query }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(null);
  const cursor = Number(query.cursor || 0);
  useEffect(() => {
    let cancelled = false;
    getConnections(query).then(page => {
      if (!cancelled) setPages([{ ...page, cursor }]);
    }).catch(() => { if (!cancelled) setFailed(cursor); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query, cursor]);

  async function load(next) {
    setFailed(null);
    setLoading(true);
    try {
      const page = await getConnections({ ...query, cursor: next });
      setPages(old => [...old, { ...page, cursor: next }].sort((a, b) => a.cursor - b.cursor));
    } catch { setFailed(next); }
    finally { setLoading(false); }
  }

  const more = (label, next) => next != null &&
    <button className="connection-more" disabled={loading} onClick={() => load(next)}>{label}</button>;
  return <div className="connection-results">
    {more("↑ Dřívější spojení", pages[0]?.earlier)}
    {pages.flatMap(page => page.results.map((result, i) => {
      const index = page.cursor + i;
      return <ConnectionCard key={index} result={result} index={index} query={{ ...query, cursor: page.cursor }}
        expanded={window.location.hash === "#cesta-" + index} />;
    }))}
    {pages[0]?.results.length === 0 && <p role="status">Mezi těmito zastávkami není žádné spojení.</p>}
    {more("↓ Pozdější spojení", pages.at(-1)?.later)}
    {loading && <p role="status">Hledám spojení…</p>}
    {failed !== null && <p role="alert">Spojení se nepodařilo načíst. <button onClick={() => load(failed)}>Zkusit znovu</button></p>}
  </div>;
}

export default function ConnectionsPage() {
  const [query] = useState(() => Object.fromEntries(new URLSearchParams(window.location.search)));
  const [stops, setStops] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { getStops().then(setStops).catch(() => setFailed(true)); }, []);
  return <Layout>
    <div className="connections">
      <h1 className="page-title">Spojení</h1>
      {failed ? <p role="alert">Nepodařilo se načíst zastávky. <button onClick={() => window.location.reload()}>Zkusit znovu</button></p>
        : stops ? <SearchForm stops={stops} query={query} /> : <p role="status">Načítám zastávky…</p>}
      {query.from && query.to && <Results query={query} />}
    </div>
  </Layout>;
}
