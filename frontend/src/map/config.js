// Konfigurace mapy kampusu. Endpointy se nastavují tady (nebo přes env), ne v komponentách.
import { API_URL } from "../api";

// Zastávky: odpověď je pole objektů { id, name, x, y }.
// Jiný endpoint lze nastavit proměnnou VITE_STOPS_URL (např. ve frontend/.env).
export const STOPS_ENDPOINT = import.meta.env.VITE_STOPS_URL ?? `${API_URL}/v1/stops`;

// Až budou linky a vozidla, doplňte jejich endpointy sem (stejný mechanismus jako zastávky).
export const LINES_ENDPOINT = null;
export const VEHICLES_ENDPOINT = null;

// Velikost mapového prostoru (mapové jednotky).
export const MAP_BOUNDS = { x: 0, y: 0, width: 10, height: 11 };

// Souřadnice zastávek v API jsou v rozsahu cca 0–100, mapa v 0–10.
export const STOP_COORD_SCALE = 0.1;

// Vrstvy v pořadí vykreslení (spodní první). mock = zatím jen přepínač bez dat.
export const LAYERS = [
  { id: "roads", label: "Silnice" },
  { id: "buildings", label: "Budovy" },
  { id: "lines", label: "Linky", mock: true },
  { id: "stops", label: "Zastávky" },
  { id: "vehicles", label: "Vozidla", mock: true },
];
