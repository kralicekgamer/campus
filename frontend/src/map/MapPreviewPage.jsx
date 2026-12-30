import "./preview.css";
import { useState } from "react";
import { SiteHeader } from "../Layout";
import CampusMap from "./CampusMap";
import mapA from "./data/map.json";
import mapB from "./data/map-seed-20261210.json";
import mapC from "./data/map-seed-20261211.json";
import { PREVIEW_SEEDS } from "./data/seeds";

const BASE_MAPS = [mapA, mapB, mapC];

export default function MapPreviewPage() {
  const [generatedMaps, setGeneratedMaps] = useState([]);
  const [selectedSeed, setSelectedSeed] = useState(BASE_MAPS[0].seed);
  const [chosenSeed, setChosenSeed] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const maps = [...BASE_MAPS, ...generatedMaps];
  const map = maps.find((candidate) => candidate.seed === selectedSeed) ?? BASE_MAPS[0];

  async function generateCandidates() {
    setGenerating(true);
    setError("");
    setChosenSeed(null);
    try {
      const used = new Set(maps.map((candidate) => candidate.seed));
      const seeds = [];
      while (seeds.length < 3) {
        const values = new Uint32Array(1);
        window.crypto.getRandomValues(values);
        const seed = values[0];
        if (!used.has(seed)) {
          used.add(seed);
          seeds.push(seed);
        }
      }
      const candidates = await Promise.all(
        seeds.map(async (seed) => {
          const response = await fetch(`/__map-preview/generate?seed=${seed}`);
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || `Seed ${seed} se nepodařilo vygenerovat.`);
          return result;
        }),
      );
      setGeneratedMaps(candidates);
      setSelectedSeed(candidates[0].seed);
    } catch (generationError) {
      setError(generationError.message || "Seedy se nepodařilo vygenerovat.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="map-page map-preview-page">
      <SiteHeader />
      <main className="map-preview">
        <div className="map-preview__heading">
          <div>
            <h1>Vyber si podobu mapy</h1>
            <p>
              {map.roads.length} ulic · {map.buildings.length} budov · seed {map.seed}
            </p>
          </div>
          <div className="map-preview__choices" role="group" aria-label="Vyberte seed mapy">
            {maps.map((candidate, index) => (
              <button
                key={candidate.seed}
                type="button"
                aria-pressed={selectedSeed === candidate.seed}
                onClick={() => setSelectedSeed(candidate.seed)}
              >
                {index < PREVIEW_SEEDS.length
                  ? `Seed ${candidate.seed}`
                  : `Nový ${index - PREVIEW_SEEDS.length + 1}`}
              </button>
            ))}
          </div>
        </div>
        <div className="map-preview__generator">
          <div>
            <strong>Vygeneruj tři nové mapy</strong>
            <span>Každá dostane vlastní náhodný seed. Pak si jednu vyber.</span>
          </div>
          <button type="button" onClick={generateCandidates} disabled={generating}>
            {generating ? "Generuji mapy…" : "Vygenerovat 3 seedy"}
          </button>
          {chosenSeed !== null && (
            <p className="map-preview__chosen" role="status">
              Vybraný seed: {chosenSeed}
            </p>
          )}
          {error && (
            <p className="map-preview__error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="map-preview__canvas">
          <CampusMap mapData={map} stopsOverride={map.stops} />
          <button className="map-preview__select" type="button" onClick={() => setChosenSeed(map.seed)}>
            Vybrat seed {map.seed}
          </button>
        </div>
      </main>
    </div>
  );
}
