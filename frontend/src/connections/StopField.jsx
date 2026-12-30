import { useState, useRef } from "react";
import { searchStops } from "../search";

export default function StopField({ id, label, stops, value, change }) {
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
      const next =
        event.key === "ArrowDown"
          ? (active + 1) % matches.length
          : active <= 0
            ? matches.length - 1
            : active - 1;
      setOpen(true);
      setActive(next);
      document.getElementById(id + next)?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <div className="connection-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={input}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-activedescendant={open && matches[active] ? id + active : undefined}
        value={value.name}
        required
        placeholder="Vyberte zastávku"
        onFocus={(e) => {
          e.target.select();
          setOpen(true);
          setActive(-1);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={keyDown}
        onChange={(e) => {
          change({ name: e.target.value });
          setActive(0);
          setOpen(true);
        }}
      />
      {open && (
        <ul id={id + "-list"} role="listbox" aria-label={label}>
          {!matches.length && <li role="presentation">Žádná taková zastávka</li>}
          {matches.map((stop, i) => (
            <li
              role="option"
              key={stop.id}
              id={id + i}
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(stop)}
            >
              {stop.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
