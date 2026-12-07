import { useEffect, useRef, useState } from "react";
import { panViewBox, zoomViewBox } from "./viewBox";

const WHEEL_ZOOM_STEP = 1.0015; // na pixel posunu kolečka

/** Převede bod obrazovky (clientX/Y) na mapové souřadnice podle dané matice. */
function toMap(matrix, clientX, clientY) {
  return {
    x: matrix.a * clientX + matrix.c * clientY + matrix.e,
    y: matrix.b * clientX + matrix.d * clientY + matrix.f,
  };
}

function midpoint(pointers) {
  const [a, b] = [...pointers.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
}

/**
 * SVG plátno se zoomem (kolečko, pinch) a posunem (tažení). Zoom a posun mění jen viewBox,
 * obsah (vrstvy) se nepřepočítává.
 */
export default function MapCanvas({ bounds, padding = 0.2, children, label = "Mapa kampusu" }) {
  const svgRef = useRef(null);
  const [viewBox, setViewBox] = useState({
    x: bounds.x - padding,
    y: bounds.y - padding,
    width: bounds.width + 2 * padding,
    height: bounds.height + 2 * padding,
  });
  const viewBoxRef = useRef(viewBox);
  viewBoxRef.current = viewBox;
  // Stav gesta: aktivní ukazatele, viewBox + matice na začátku gesta, zda se táhlo.
  const gesture = useRef({ pointers: new Map(), start: null, dragged: false });

  const inverseMatrix = () => svgRef.current.getScreenCTM().inverse();

  // Kolečko: listener musí být nepasivní, aby šlo zabránit scrollu stránky.
  useEffect(() => {
    const svg = svgRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      const anchor = toMap(inverseMatrix(), e.clientX, e.clientY);
      const k = WHEEL_ZOOM_STEP ** (e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
      setViewBox((vb) => zoomViewBox(vb, k, anchor));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  // Nové gesto začíná při každé změně počtu prstů, aby přechod pan ↔ pinch neskákal.
  const startGesture = () => {
    const g = gesture.current;
    g.start = g.pointers.size
      ? { vb: viewBoxRef.current, matrix: inverseMatrix(), ...midpointOrSingle(g.pointers) }
      : null;
  };

  const midpointOrSingle = (pointers) =>
    pointers.size >= 2 ? midpoint(pointers) : { ...[...pointers.values()][0], dist: 0 };

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const g = gesture.current;
    if (g.pointers.size === 0) g.dragged = false;
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startGesture();
  };

  const onPointerMove = (e) => {
    const g = gesture.current;
    if (!g.pointers.has(e.pointerId) || !g.start) return;
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { vb, matrix } = g.start;
    const now = midpointOrSingle(g.pointers);
    // Zachytit ukazatel až po skutečném tažení, jinak by klik na zastávku nedošel k ní.
    if (!g.dragged && Math.hypot(now.x - g.start.x, now.y - g.start.y) < 4 && g.pointers.size < 2) return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    g.dragged = true;
    const startMap = toMap(matrix, g.start.x, g.start.y);
    const nowMap = toMap(matrix, now.x, now.y);
    if (g.pointers.size >= 2 && now.dist > 0) {
      setViewBox(zoomViewBox(vb, g.start.dist / now.dist, startMap, nowMap));
    } else {
      setViewBox(panViewBox(vb, nowMap.x - startMap.x, nowMap.y - startMap.y));
    }
  };

  const onPointerEnd = (e) => {
    const g = gesture.current;
    if (!g.pointers.delete(e.pointerId)) return;
    startGesture();
  };

  // Po tažení nespouštět klik (např. na zastávku pod kurzorem).
  const onClickCapture = (e) => {
    if (gesture.current.dragged) e.stopPropagation();
  };

  return (
    <svg
      ref={svgRef}
      className="map-canvas"
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      // slice: mapa vyplní celou plochu (bez prázdných pruhů po stranách), zbytek se dá doposunout
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={onClickCapture}
    >
      <rect className="map-ground" x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} />
      {children}
    </svg>
  );
}
