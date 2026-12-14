/**
 * Zastávky jako kroužky s popiskem. Souřadnice x, y z API se přepočítají stejně jako v generátoru
 * (stopTransform z map.json), takže zastávka leží přesně na silnici své linky.
 * Klik (nebo Enter) volá onStopClick(stop). Zastávky bez souřadnic se přeskočí.
 */
export default function StopsLayer({ stops, transform, selectedStopId, selectedDotRef, onStopClick }) {
  const { scale, offset } = transform;
  return stops
    .filter((s) => s.x != null && s.y != null)
    .map((stop) => (
      <g
        key={stop.id}
        className="map-stop"
        transform={`translate(${stop.x * scale + offset.x} ${stop.y * scale + offset.y})`}
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={String(selectedStopId === stop.id)}
        aria-label={`Zastávka ${stop.name}${stop.is_on_request ? " (na znamení)" : ""}`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onStopClick(stop)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onStopClick(stop);
          }
        }}
      >
        <circle
          ref={selectedStopId === stop.id ? selectedDotRef : null}
          className="map-stop__dot"
          r="0.32"
        />
        <text className="map-stop__label" x="0.5" y="-0.4">
          {stop.name}
        </text>
      </g>
    ));
}
