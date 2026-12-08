import CampusMap from "./map/CampusMap";
import { SiteHeader } from "./Layout";

/** Stránka s mapou: hlavička webu a pod ní mapa přes celý zbytek obrazovky. */
export default function MapPage() {
  return (
    <div className="map-page">
      <SiteHeader />
      <main className="map-page__map">
        <CampusMap />
      </main>
    </div>
  );
}
