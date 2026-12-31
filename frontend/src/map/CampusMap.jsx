import Notice from "../shared/Notice";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getNetwork } from "../api";
import { liveNetwork } from "./liveNetwork";
import Buildings from "./Buildings";
import defaultMap from "./data/map.json";
import LayerControl from "./LayerControl";
import LinesLayer from "./LinesLayer";
import MapCanvas from "./MapCanvas";
import Roads from "./Roads";
import { buildLineRoutes } from "./roadRouting";
import StopsLayer from "./StopsLayer";
import StopPopup from "./StopPopup";
import "./map.css";

// Stromy jako jedna cesta z kroužků (stovky stromů = jeden prvek v DOM).
// Vrstvy v pořadí vykreslení (spodní první).
const LAYERS = [
  { id: "roads", label: "Silnice" },
  { id: "buildings", label: "Budovy" },
  { id: "lines", label: "Linky" },
  { id: "stops", label: "Zastávky" },
  { id: "vehicles", label: "Vozidla", mock: true },
];

/**
 * Mapa: vygenerovaný čtverec (data/map.json), oříznutý na tvar místa, které dostane (PC na šířku, telefon na výšku).
 * Podklad (bez přepínače): parky a stromy.
 * Vrstvy jdou vypnout v panelu vpravo dole; kliknutí na zastávku otevře stručné textové informace přímo nad mapou.
 * Zoom (kolečko, pinch) a posun (tažení) jsou omezené na čtverec, mimo mapu se vyjet nedá.
 */
export default function CampusMap({ mapData = defaultMap, stopsOverride }) {
  const map = mapData;
  const previewRoutes = useMemo(() => (stopsOverride ? buildLineRoutes(map) : []), [map, stopsOverride]);
  const treesPath = map.trees
    .map(([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`)
    .join("");
  const { size } = map;
  const [visible, setVisible] = useState(() => Object.fromEntries(LAYERS.map((l) => [l.id, !l.mock])));
  const toggle = (id) => setVisible((v) => ({ ...v, [id]: !v[id] }));
  const [stops, setStops] = useState(() =>
    stopsOverride
      ? { status: "ready", data: stopsOverride, error: "" }
      : { status: "loading", data: [], error: "" },
  );
  const [selectedStop, setSelectedStop] = useState(null);
  const popupRef = useRef(null);
  const dotRef = useRef(null);
  const closePopup = useCallback(() => {
    dotRef.current?.parentElement?.focus();
    setSelectedStop(null);
  }, []);

  useLayoutEffect(() => {
    const popup = popupRef.current;
    const dot = dotRef.current;
    if (!popup || !dot) return;
    const mapElement = popup.parentElement;
    const position = () => {
      const bounds = mapElement.getBoundingClientRect();
      const marker = dot.getBoundingClientRect();
      const margin = 10;
      const gap = 12;
      const leftSpace = marker.left - bounds.left - gap - margin;
      const rightSpace = bounds.right - marker.right - gap - margin;
      const onRight = rightSpace >= leftSpace;
      const centerY = marker.top + marker.height / 2 - bounds.top;
      const sideSpace = Math.max(leftSpace, rightSpace);
      popup.style.maxWidth = `${sideSpace >= 230 ? sideSpace : bounds.width - 2 * margin}px`;
      const { width, height } = popup.getBoundingClientRect();
      const x = onRight ? marker.right - bounds.left + gap : marker.left - bounds.left - gap - width;
      popup.style.left = `${Math.max(margin, Math.min(x, bounds.width - width - margin))}px`;
      popup.style.top = `${Math.max(margin, Math.min(centerY - height / 2, bounds.height - height - margin))}px`;
    };
    position();
    popup.focus({ preventScroll: true });
    const resize = new ResizeObserver(position);
    resize.observe(mapElement);
    resize.observe(popup);
    const camera = new MutationObserver(position);
    camera.observe(dot.ownerSVGElement, { attributeFilter: ["viewBox"] });
    return () => {
      resize.disconnect();
      camera.disconnect();
    };
  }, [selectedStop, visible.stops]);

  useEffect(() => {
    setSelectedStop(null);
    if (stopsOverride) {
      setStops({ status: "ready", data: stopsOverride, error: "" });
      return;
    }
    let cancelled = false;
    getNetwork()
      .then((network) => {
        if (cancelled) return;
        const { stops: data, routes } = liveNetwork(map, network);
        setStops({ status: "ready", data, routes, error: "" });
      })
      .catch((e) => {
        if (!cancelled) setStops({ status: "error", data: [], error: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [map, stopsOverride]);

  useEffect(() => {
    if (!selectedStop) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") closePopup();
    };
    const closeOutside = (event) => {
      if (!popupRef.current?.contains(event.target) && !event.target.closest(".map-stop")) {
        setSelectedStop(null);
      }
    };
    document.addEventListener("click", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedStop, closePopup]);

  const content = {
    roads: <Roads roads={map.roads} />,
    buildings: <Buildings buildings={map.buildings} />,
    lines: <LinesLayer routes={stops.routes ?? previewRoutes} />,
    stops: (
      <StopsLayer
        stops={stops.data}
        transform={map.stopTransform}
        selectedStopId={selectedStop?.id}
        selectedDotRef={dotRef}
        onStopClick={setSelectedStop}
      />
    ),
  };

  const stopsMessage =
    stops.status === "loading"
      ? "Načítám zastávky…"
      : stops.status === "error"
        ? stops.error
        : stops.data.length === 0
          ? "Zatím nejsou evidované žádné zastávky."
          : "";

  return (
    <div className="campus-map">
      <MapCanvas size={size} home={map.home}>
        <rect className="map-ground" width={size} height={size} />
        {/* parky a stromy jsou součást podkladu, nemají vlastní přepínač */}
        {map.parks.map((p, i) => (
          <polygon key={i} className="map-park" points={p.points.join(" ")} />
        ))}
        <path className="map-tree" d={treesPath} />
        {/* Vrstva zůstává v DOM, jen se skryje (rychlé zapnutí zpět). */}
        {LAYERS.map((l) => (
          <g
            key={l.id}
            className={`map-layer map-layer--${l.id}`}
            display={visible[l.id] ? undefined : "none"}
          >
            {content[l.id]}
          </g>
        ))}
      </MapCanvas>
      {stopsMessage && visible.stops && (
        <Notice
          className="map-status"
          error={stops.status === "error"}
          retry={stops.status === "error" && (() => window.location.reload())}
        >
          {stopsMessage}
        </Notice>
      )}
      {selectedStop && visible.stops && (
        <StopPopup
          key={selectedStop.id}
          stop={selectedStop}
          lines={
            stopsOverride
              ? map.lines.filter((line) => selectedStop.lines?.includes(line.number))
              : selectedStop.lines
          }
          preview={Boolean(stopsOverride)}
          popupRef={popupRef}
          onClose={closePopup}
        />
      )}
      <LayerControl layers={LAYERS} visible={visible} onToggle={toggle} />
    </div>
  );
}
