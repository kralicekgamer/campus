import { useEffect, useState } from "react";
import { getStops } from "../api";
import Buildings from "./Buildings";
import defaultMap from "./data/map.json";
import LayerControl from "./LayerControl";
import MapCanvas from "./MapCanvas";
import Roads from "./Roads";
import StopsLayer from "./StopsLayer";
import "./map.css";

// Stromy jako jedna cesta z kroužků (stovky stromů = jeden prvek v DOM).
// Vrstvy v pořadí vykreslení (spodní první). mock = zatím jen přepínač bez dat ("připravujeme").
const LAYERS = [
  { id: "roads", label: "Silnice" },
  { id: "buildings", label: "Budovy" },
  { id: "lines", label: "Linky", mock: true },
  { id: "stops", label: "Zastávky" },
  { id: "vehicles", label: "Vozidla", mock: true },
];

/**
 * Mapa: vygenerovaný čtverec (data/map.json), oříznutý na tvar místa, které dostane (PC na šířku, telefon na výšku).
 * Podklad (bez přepínače): parky a stromy.
 * Vrstvy jdou vypnout v panelu vpravo dole; fungují silnice, budovy a zastávky (z API, klik = detail), linky a vozidla jsou připravené přepínače.
 * Zoom (kolečko, pinch) a posun (tažení) jsou omezené na čtverec, mimo mapu se vyjet nedá.
 */
export default function CampusMap({ mapData = defaultMap, stopsOverride }) {
  const map = mapData;
  const treesPath = map.trees.map(([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join("");
  const { size } = map;
  const [visible, setVisible] = useState(() => Object.fromEntries(LAYERS.map((l) => [l.id, true])));
  const toggle = (id) => setVisible((v) => ({ ...v, [id]: !v[id] }));
  const [stops, setStops] = useState(() => stopsOverride
    ? { status: "ready", data: stopsOverride, error: "" }
    : { status: "loading", data: [], error: "" });

  useEffect(() => {
    if (stopsOverride) {
      setStops({ status: "ready", data: stopsOverride, error: "" });
      return;
    }
    getStops()
      .then((data) => setStops({ status: "ready", data, error: "" }))
      .catch((e) => setStops({ status: "error", data: [], error: e.message }));
  }, [stopsOverride]);

  const content = {
    roads: <Roads roads={map.roads} />,
    buildings: <Buildings buildings={map.buildings} />,
    stops: (
      <StopsLayer stops={stops.data} transform={map.stopTransform} onStopClick={(stop) => (window.location.href = `/stops/${stop.id}`)} />
    ),
  };

  const stopsMessage =
    stops.status === "loading"
      ? "Načítám zastávky…"
      : stops.status === "error"
        ? stops.error
        : stops.data.length === 0
          ? "Zatím nejsou evidované žádné zastávky."
          : "";

  return (
    <div className="campus-map">
      <MapCanvas size={size} home={map.home}>
        <rect className="map-ground" width={size} height={size} />
        {/* parky a stromy jsou součást podkladu, nemají vlastní přepínač */}
        {map.parks.map((p, i) => (
          <polygon key={i} className="map-park" points={p.points.join(" ")} />
        ))}
        <path className="map-tree" d={treesPath} />
        {/* Vrstva zůstává v DOM, jen se skryje (rychlé zapnutí zpět). */}
        {LAYERS.map((l) => (
          <g key={l.id} className={`map-layer map-layer--${l.id}`} display={visible[l.id] ? undefined : "none"}>
            {content[l.id] /* mock vrstvy zatím nemají obsah */}
          </g>
        ))}
      </MapCanvas>
      {stopsMessage && visible.stops && (
        <p className={`map-status${stops.status === "error" ? " map-status--error" : ""}`} role="status">
          {stopsMessage}
        </p>
      )}
      <LayerControl layers={LAYERS} visible={visible} onToggle={toggle} />
    </div>
  );
}
