import { useState } from "react";
import Buildings from "./Buildings";
import map from "./data/map.json";
import LayerControl from "./LayerControl";
import MapCanvas from "./MapCanvas";
import Roads from "./Roads";
import "./map.css";

// Vrstvy v pořadí vykreslení (spodní první). mock = zatím jen přepínač bez dat ("připravujeme").
const LAYERS = [
  { id: "roads", label: "Silnice" },
  { id: "buildings", label: "Budovy" },
  { id: "lines", label: "Linky", mock: true },
  { id: "stops", label: "Zastávky", mock: true },
  { id: "vehicles", label: "Vozidla", mock: true },
];

/**
 * Mapa: vygenerovaný čtverec (data/map.json), oříznutý na tvar místa, které dostane (PC na šířku, telefon na výšku).
 * Domy při načtení vyrostou od středu a mají stín.
 * Vrstvy jdou vypnout v panelu vpravo dole; zatím fungují jen silnice a budovy, linky/zastávky/vozidla jsou připravené přepínače.
 * Zoom (kolečko, pinch) a posun (tažení) jsou omezené na čtverec, mimo mapu se vyjet nedá.
 */
export default function CampusMap() {
  const { size } = map;
  const [visible, setVisible] = useState(() => Object.fromEntries(LAYERS.map((l) => [l.id, true])));
  const toggle = (id) => setVisible((v) => ({ ...v, [id]: !v[id] }));

  const content = {
    roads: <Roads roads={map.roads} />,
    buildings: <Buildings buildings={map.buildings} size={size} />,
  };

  return (
    <div className="campus-map">
      <MapCanvas size={size}>
        <rect className="map-ground" width={size} height={size} />
        {/* parky jsou součást podkladu, nemají vlastní přepínač */}
        {map.parks.map((p, i) => (
          <polygon key={i} className="map-park" points={p.points.join(" ")} />
        ))}
        {/* Vrstva zůstává v DOM, jen se skryje (rychlé zapnutí zpět). */}
        {LAYERS.map((l) => (
          <g key={l.id} className={`map-layer map-layer--${l.id}`} display={visible[l.id] ? undefined : "none"}>
            {content[l.id] /* mock vrstvy zatím nemají obsah */}
          </g>
        ))}
      </MapCanvas>
      <LayerControl layers={LAYERS} visible={visible} onToggle={toggle} />
    </div>
  );
}
