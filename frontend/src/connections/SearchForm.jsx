import { useEffect, useState } from "react";
import { normalize } from "../search";
import { pragueNow, validDeparture } from "../connectionTime";
import Notice from "../shared/Notice";
import StopField from "./StopField";
import DeparturePicker from "./DeparturePicker";

export function SearchForm({ stops, query }) {
  const selection = (id) => stops.find((s) => String(s.id) === id) || { name: "" };
  const [from, setFrom] = useState(selection(query.from));
  const [to, setTo] = useState(selection(query.to));
  const [when, setWhen] = useState(() =>
    validDeparture(query) ? { date: query.date, time: query.time } : pragueNow(),
  );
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
      const matches = stops.filter((s) => normalize(s.name) === normalize(value.name.trim()));
      return matches.length === 1 ? matches[0].id : null;
    }
    const a = resolve(from),
      b = resolve(to);
    if (!a || !b) return setError("Vyberte obě zastávky ze seznamu.");
    if (a === b) return setError("Vyberte jinou cílovou zastávku.");
    window.location.assign(
      "/spojeni?" + new URLSearchParams({ from: a, to: b, ...(live ? pragueNow() : when) }),
    );
  }

  return (
    <form className="connection-form surface" onSubmit={submit}>
      <div className="connection-pair">
        <StopField id="from" label="Odkud" stops={stops} value={from} change={setFrom} />
        <button
          type="button"
          className="swap"
          aria-label="Prohodit zastávky"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
        >
          <span>⇄</span>
        </button>
        <StopField id="to" label="Kam" stops={stops} value={to} change={setTo} />
      </div>
      <div className="connection-options">
        <DeparturePicker
          when={when}
          live={live}
          onChange={(value, now = false) => {
            setWhen(value);
            setLive(now);
          }}
        />
        <button className="find-connections">Vyhledat spojení</button>
      </div>
      {error && <Notice error>{error}</Notice>}
    </form>
  );
}
