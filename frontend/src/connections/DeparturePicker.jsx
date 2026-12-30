import { useRef, useState } from "react";
import { displayDate, pragueNow, shiftTime, validDeparture } from "../connectionTime";

function Calendar({ selected, choose }) {
  const [month, setMonth] = useState(() => new Date(selected.slice(0, 7) + "-01T00:00:00Z"));
  const today = pragueNow();
  const first = (month.getUTCDay() + 6) % 7;
  const end = new Date(month);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);

  function move(delta) {
    const next = new Date(month);
    next.setUTCMonth(month.getUTCMonth() + delta);
    if (next.getUTCFullYear() >= 1 && next.getUTCFullYear() <= 9999) setMonth(next);
  }

  return (
    <>
      <div className="departure-month">
        <button type="button" aria-label="Předchozí měsíc" onClick={() => move(-1)}>
          ‹
        </button>
        <strong aria-live="polite">
          {month.toLocaleDateString("cs-CZ", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </strong>
        <button type="button" aria-label="Další měsíc" onClick={() => move(1)}>
          ›
        </button>
      </div>
      <div className="departure-days">
        {["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: end.getUTCDate() }, (_, i) => {
          const date = month.toISOString().slice(0, 8) + String(i + 1).padStart(2, "0");
          return (
            <button
              type="button"
              key={date}
              style={i ? undefined : { gridColumn: first + 1 }}
              aria-label={displayDate(date)}
              aria-pressed={date === selected}
              aria-current={date === today.date ? "date" : undefined}
              onClick={() => choose(date)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="departure-shortcuts">
        <button type="button" onClick={() => choose(today.date)}>
          Dnes
        </button>
        <button type="button" onClick={() => choose(shiftTime(today, 1440).date)}>
          Zítra
        </button>
      </div>
    </>
  );
}

function TimeEditor({ when, save }) {
  const [date, setDate] = useState(when.date);
  const [hours, setHours] = useState(when.time.slice(0, 2));
  const [minutes, setMinutes] = useState(when.time.slice(3));
  const value = { date, time: hours.padStart(2, "0") + ":" + minutes.padStart(2, "0") };
  const valid = hours && minutes && validDeparture(value);

  function adjust(step) {
    if (!valid) return;
    const next = shiftTime(value, step);
    if (!validDeparture(next)) return;
    setDate(next.date);
    setHours(next.time.slice(0, 2));
    setMinutes(next.time.slice(3));
  }

  function field(label, text, update, step) {
    return (
      <div>
        <button type="button" disabled={!valid} aria-label={"Zvýšit " + label} onClick={() => adjust(step)}>
          +
        </button>
        <input
          aria-label={label}
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          value={text}
          onFocus={(e) => e.target.select()}
          onChange={(e) => update(e.target.value.replace(/\D/g, ""))}
          onBlur={() => text && update(text.padStart(2, "0"))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (valid) save(value);
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              adjust(e.key === "ArrowUp" ? step : -step);
            }
          }}
        />
        <button type="button" disabled={!valid} aria-label={"Snížit " + label} onClick={() => adjust(-step)}>
          −
        </button>
      </div>
    );
  }

  return (
    <>
      <p className="departure-day" aria-live="polite">
        {displayDate(date)}
      </p>
      <div className="departure-digits">
        {field("hodiny", hours, setHours, 60)}
        <span>:</span>
        {field("minuty", minutes, setMinutes, 1)}
      </div>
      {!valid && <p role="alert">Zadejte čas od 00:00 do 23:59.</p>}
      <div className="departure-shortcuts">
        <button type="button" disabled={!valid} onClick={() => adjust(-15)}>
          −15 min
        </button>
        <button type="button" onClick={() => save(pragueNow(), true)}>
          Teď
        </button>
        <button type="button" disabled={!valid} onClick={() => adjust(15)}>
          +15 min
        </button>
      </div>
      <button className="find-connections" type="button" disabled={!valid} onClick={() => save(value)}>
        Potvrdit čas
      </button>
    </>
  );
}

export default function DeparturePicker({ when, live, onChange }) {
  const dialog = useRef(null);
  const [editing, setEditing] = useState(null);

  function save(value, now = false) {
    onChange(value, now);
    dialog.current.close();
  }

  function trigger(type, label, value, icon) {
    return (
      <button
        type="button"
        className="departure-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setEditing({ type, when });
          dialog.current.showModal();
        }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
        <span>
          {label}
          <strong>{value}</strong>
        </span>
      </button>
    );
  }

  return (
    <>
      {trigger(
        "date",
        when.date === pragueNow().date ? "Dnes" : "Datum",
        displayDate(when.date),
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4m10-4v4M3 10h18" />
        </>,
      )}
      {trigger(
        "time",
        live ? "Teď" : "Čas odjezdu",
        when.time,
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>,
      )}
      <dialog
        ref={dialog}
        className="departure-dialog"
        aria-labelledby="picker-heading"
        onClose={() => setEditing(null)}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <header>
            <h2 id="picker-heading">{editing?.type === "date" ? "Datum odjezdu" : "Čas odjezdu"}</h2>
            <button type="button" aria-label="Zavřít" onClick={() => dialog.current.close()}>
              ×
            </button>
          </header>
          {editing?.type === "date" && (
            <Calendar selected={editing.when.date} choose={(date) => save({ ...editing.when, date })} />
          )}
          {editing?.type === "time" && <TimeEditor when={editing.when} save={save} />}
        </div>
      </dialog>
    </>
  );
}
