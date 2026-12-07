import { STOP_COORD_SCALE } from "./config";

/**
 * Zastávky jako kroužky s popiskem. Detail zatím není; klik volá volitelný onStopClick(stop).
 * Zastávky bez souřadnic se přeskočí.
 */
export default function StopsLayer({ stops, onStopClick }) {
  return (
    <>
      {stops
        .filter((s) => s.x != null && s.y != null)
        .map((stop) => {
          const x = stop.x * STOP_COORD_SCALE;
          const y = stop.y * STOP_COORD_SCALE;
          const clickable = Boolean(onStopClick);
          return (
            <g
              key={stop.id}
              className={clickable ? "map-stop map-stop--clickable" : "map-stop"}
              transform={`translate(${x} ${y})`}
              onClick={clickable ? () => onStopClick(stop) : undefined}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              onKeyDown={clickable ? (e) => e.key === "Enter" && onStopClick(stop) : undefined}
            >
              <circle className="map-stop__dot" r="0.16" />
              <text className="map-stop__label" x="0.24" y="-0.2">
                {stop.name}
              </text>
            </g>
          );
        })}
    </>
  );
}
