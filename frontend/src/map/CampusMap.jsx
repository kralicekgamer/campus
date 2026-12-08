import Buildings from "./Buildings";
import map from "./data/map.json";
import MapCanvas from "./MapCanvas";
import Roads from "./Roads";
import "./map.css";

/**
 * Mapa: vygenerovaný čtverec (data/map.json), oříznutý na tvar místa, které dostane (PC na šířku, telefon na výšku).
 * Domy při načtení vyrostou od středu a mají stín.
 * Zoom (kolečko, pinch) a posun (tažení) jsou omezené na čtverec, mimo mapu se vyjet nedá.
 */
export default function CampusMap() {
  const { size } = map;
  return (
    <div className="campus-map">
      <MapCanvas size={size}>
        <rect className="map-ground" width={size} height={size} />
        {map.parks.map((p, i) => (
          <polygon key={i} className="map-park" points={p.points.join(" ")} />
        ))}
        <Roads roads={map.roads} />
        <Buildings buildings={map.buildings} size={size} />
      </MapCanvas>
    </div>
  );
}
