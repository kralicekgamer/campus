import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { clampViewBox, fitViewBox, panViewBox, zoomViewBox } from "./viewBox";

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
 * Ploché ortografické SVG zobrazení shora se zoomem (kolečko, pinch) a posunem (tažení), omezené na čtverec mapy 0..size.
 * Zoom a posun mění jen viewBox, obsah se nepřepočítává. Výchozí pohled = celý box `home` (např. všechny zastávky).
 */
export default function MapCanvas({
  size,
  home = { x: 0, y: 0, width: size, height: size },
  children,
  label = "Mapa",
}) {
  const svgRef = useRef(null);
  const aspectRef = useRef(1); // šířka / výška plátna; viewBox má vždy stejný poměr
  const [viewBox, setViewBox] = useState(home);
  const fitted = useRef(false); // výchozí pohled se nastaví jen při prvním změření
  const viewBoxRef = useRef(viewBox);
  viewBoxRef.current = viewBox;
  // Stav gesta: aktivní ukazatele, viewBox + matice na začátku gesta, zda se táhlo.
  const gesture = useRef({ pointers: new Map(), start: null, dragged: false });

  const inverseMatrix = () => svgRef.current.getScreenCTM().inverse();

  // Změna velikosti plátna (otočení telefonu, okno): přizpůsobit poměr viewBoxu a znovu oříznout.
  // Layout effect + okamžité změření: výchozí pohled je správně už při prvním vykreslení.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const fit = () => {
      const { width, height } = svg.getBoundingClientRect();
      if (!width || !height) return;
      const aspect = width / height;
      aspectRef.current = aspect;
      if (!fitted.current) {
        fitted.current = true;
        setViewBox(fitViewBox(home, size, aspect));
        return;
      }
      // clampViewBox zmenší šířku na max oddálení a drží střed
      setViewBox((vb) =>
        clampViewBox(
          { ...vb, height: vb.width / aspect, y: vb.y + (vb.height - vb.width / aspect) / 2 },
          size,
          aspect,
        ),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [size]); // home se použije jen pro první pohled

  // Kolečko: listener musí být nepasivní, aby šlo zabránit scrollu stránky.
  useEffect(() => {
    const svg = svgRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      const anchor = toMap(inverseMatrix(), e.clientX, e.clientY);
      const k = WHEEL_ZOOM_STEP ** (e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
      setViewBox((vb) => zoomViewBox(vb, k, anchor, anchor, size, aspectRef.current));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [size]);

  const midpointOrSingle = (pointers) =>
    pointers.size >= 2 ? midpoint(pointers) : { ...[...pointers.values()][0], dist: 0 };

  // Nové gesto začíná při každé změně počtu prstů, aby přechod pan ↔ pinch neskákal.
  const startGesture = () => {
    const g = gesture.current;
    g.start = g.pointers.size
      ? { vb: viewBoxRef.current, matrix: inverseMatrix(), ...midpointOrSingle(g.pointers) }
      : null;
  };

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
    // Zachytit ukazatel až po skutečném tažení, ať budoucí kliky na prvky mapy fungují.
    if (!g.dragged && Math.hypot(now.x - g.start.x, now.y - g.start.y) < 4 && g.pointers.size < 2) return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    g.dragged = true;
    const startMap = toMap(matrix, g.start.x, g.start.y);
    const nowMap = toMap(matrix, now.x, now.y);
    const aspect = aspectRef.current;
    if (g.pointers.size >= 2 && now.dist > 0) {
      setViewBox(zoomViewBox(vb, g.start.dist / now.dist, startMap, nowMap, size, aspect));
    } else {
      setViewBox(panViewBox(vb, nowMap.x - startMap.x, nowMap.y - startMap.y, size, aspect));
    }
  };

  const onPointerEnd = (e) => {
    const g = gesture.current;
    if (!g.pointers.delete(e.pointerId)) return;
    startGesture();
  };

  // Po tažení nespouštět klik na prvek pod kurzorem.
  const onClickCapture = (e) => {
    if (gesture.current.dragged && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <svg
      ref={svgRef}
      className="map-canvas"
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={onClickCapture}
    >
      {children}
    </svg>
  );
}
