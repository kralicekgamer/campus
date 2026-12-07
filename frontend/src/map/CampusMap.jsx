import { useState } from "react";
import Buildings from "./Buildings";
import { LAYERS, MAP_BOUNDS, STOPS_ENDPOINT } from "./config";
import buildingsData from "./data/buildings.json";
import roadsData from "./data/roads.json";
import LayerControl from "./LayerControl";
import LinesLayer from "./LinesLayer";
import MapCanvas from "./MapCanvas";
import Roads from "./Roads";
import StopsLayer from "./StopsLayer";
import useMapData from "./useMapData";
import VehiclesLayer from "./VehiclesLayer";
import "./map.css";

/**
 * Interaktivní mapa kampusu. Samostatná komponenta, vyplní svého rodiče.
 * Props: stopsUrl (výchozí z config.js), onStopClick(stop) pro budoucí detail zastávky.
 */
export default function CampusMap({ stopsUrl = STOPS_ENDPOINT, onStopClick }) {
  const [visible, setVisible] = useState(() => Object.fromEntries(LAYERS.map((l) => [l.id, true])));
  const stops = useMapData(stopsUrl);

  const toggle = (id) => setVisible((v) => ({ ...v, [id]: !v[id] }));

  // Vrstva zůstává v DOM, jen se skryje (rychlé zapnutí zpět).
  const layer = (id, content) => (
    <g key={id} className={`map-layer map-layer--${id}`} display={visible[id] ? undefined : "none"}>
      {content}
    </g>
  );

  const content = {
    roads: <Roads roads={roadsData} />,
    buildings: <Buildings buildings={buildingsData} />,
    lines: <LinesLayer />,
    stops: <StopsLayer stops={stops.data} onStopClick={onStopClick} />,
    vehicles: <VehiclesLayer />,
  };

  const stopsMessage =
    stops.status === "loading"
      ? "Načítám zastávky…"
      : stops.status === "error"
        ? `Zastávky se nepodařilo načíst: ${stops.error}`
        : stops.status === "ready" && stops.data.length === 0
          ? "Zatím nejsou evidované žádné zastávky."
          : "";

  return (
    <div className="campus-map">
      <MapCanvas bounds={MAP_BOUNDS}>{LAYERS.map((l) => layer(l.id, content[l.id]))}</MapCanvas>
      {stopsMessage && visible.stops && (
        <p className={`map-status${stops.status === "error" ? " map-status--error" : ""}`} role="status">
          {stopsMessage}
        </p>
      )}
      <LayerControl layers={LAYERS} visible={visible} onToggle={toggle} />
    </div>
  );
}
