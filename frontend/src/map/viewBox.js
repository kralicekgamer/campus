// Výpočty viewBoxu pro zoom a posun. Čisté funkce, ať jdou otestovat bez prohlížeče.

// Meze zoomu: šířka viditelné oblasti v mapových jednotkách.
export const ZOOM_LIMITS = { minWidth: 1, maxWidth: 30 };

/**
 * Přiblíží/oddálí viewBox faktorem k (k < 1 = přiblížení) tak, aby mapový bod `anchor`
 * zůstal pod stejným místem obrazovky. `screenAnchor` je stejné místo obrazovky převedené
 * do mapových souřadnic původního viewBoxu (u kolečka je to totéž co anchor, u pinch gesta
 * se prsty mezitím posunou).
 */
export function zoomViewBox(vb, k, anchor, screenAnchor = anchor) {
  const width = clamp(vb.width * k, ZOOM_LIMITS.minWidth, ZOOM_LIMITS.maxWidth);
  const f = width / vb.width;
  return {
    x: anchor.x - (screenAnchor.x - vb.x) * f,
    y: anchor.y - (screenAnchor.y - vb.y) * f,
    width,
    height: vb.height * f,
  };
}

export function panViewBox(vb, dx, dy) {
  return { ...vb, x: vb.x - dx, y: vb.y - dy };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}
