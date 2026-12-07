import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import StopsPage from "./StopsPage";
import StopDetailPage from "./StopDetailPage";
import MapPage from "./MapPage";
import "./index.css";

// shortcut: pathname switch instead of a router library; add react-router once there are more pages
function Page() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/stops") return <StopsPage />;
  if (path === "/mapa") return <MapPage />;
  const detail = path.match(/^\/stops\/(\d+)$/);
  if (detail) return <StopDetailPage id={detail[1]} />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>
);
