import "./index.css";
import ConnectionsPage from "./ConnectionsPage";
import { TripPage } from "./Timetable";
import React, { Suspense, lazy } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import StatusPage from "./StatusPage";
import StopsPage from "./StopsPage";
import StopDetailPage from "./StopDetailPage";
import MapPage from "./MapPage";
import LinesPage from "./LinesPage";
import LineDetailPage from "./LineDetailPage";
import IntroGate from "./intro/IntroGate";
import ErrorPage from "./shared/ErrorPage";

const MapPreviewPage = import.meta.env.DEV ? lazy(() => import("./map/MapPreviewPage")) : null;

// shortcut: pathname switch instead of a router library; add react-router once there are more pages
function Page() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return <App />;
  if (path === "/status") return <StatusPage />;
  if (path === "/spojeni") return <ConnectionsPage />;
  if (path === "/stops") return <StopsPage />;
  if (path === "/linky") return <LinesPage />;
  if (import.meta.env.DEV && path === "/mapa/nahledy") {
    return (
      <Suspense fallback={<p className="map-preview-loading">Načítám mapové náhledy…</p>}>
        <MapPreviewPage />
      </Suspense>
    );
  }
  if (path === "/mapa") return <MapPage />;
  const trip = path.match(/^\/spoje\/(\d+)$/);
  if (trip) return <TripPage id={trip[1]} />;
  const lineDetail = path.match(/^\/linky\/(\d+)$/);
  if (lineDetail) return <LineDetailPage id={lineDetail[1]} />;
  const detail = path.match(/^\/stops\/(\d+)$/);
  if (detail) return <StopDetailPage id={detail[1]} />;
  return <ErrorPage href="/spojeni" label="Vyhledat spojení" />;
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <IntroGate>
      <Page />
    </IntroGate>
  </React.StrictMode>,
);
