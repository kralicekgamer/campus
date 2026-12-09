import { useState } from "react";
import { SiteHeader } from "../Layout";
import CampusMap from "./CampusMap";
import mapA from "./data/map.json";
import mapB from "./data/map-seed-20261210.json";
import mapC from "./data/map-seed-20261211.json";
import { PREVIEW_SEEDS } from "./data/seeds";

const MAPS = [mapA, mapB, mapC];

export default function MapPreviewPage() {
  const [selected, setSelected] = useState(0);
  const map = MAPS[selected];

  return (
    <div className="map-page map-preview-page">
      <SiteHeader />
      <main className="map-preview">
        <div className="map-preview__heading">
          <div>
            <h1>Porovnání generovaných seedů</h1>
            <p>{map.roads.length} ulic · {map.buildings.length} budov · seed {map.seed}</p>
          </div>
          <div className="map-preview__choices" role="group" aria-label="Vyberte seed mapy">
            {PREVIEW_SEEDS.map((seed, index) => (
              <button
                key={seed}
                type="button"
                aria-pressed={selected === index}
                onClick={() => setSelected(index)}
              >
                Seed {seed}
              </button>
            ))}
          </div>
        </div>
        <div className="map-preview__canvas">
          <CampusMap mapData={map} stopsOverride={map.stops} />
        </div>
      </main>
    </div>
  );
}
