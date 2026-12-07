import CampusMap from "./map/CampusMap";
import { SiteHeader } from "./Layout";

/** Stránka s mapou kampusu: hlavička webu a pod ní mapa přes celý zbytek obrazovky. */
export default function MapPage() {
  return (
    <div className="map-page">
      <SiteHeader />
      <main className="map-page__map">
        <CampusMap onStopClick={(stop) => (window.location.href = `/stops/${stop.id}`)} />
      </main>
    </div>
  );
}
