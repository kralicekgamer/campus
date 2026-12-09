// Výpočty viewBoxu pro zoom a posun. Čisté funkce, ať jdou otestovat bez prohlížeče.
// ViewBox má vždy poměr stran plátna (aspect = šířka / výška), takže viditelná plocha = viewBox
// a stačí ho držet uvnitř čtverce mapy 0..size.

// Nejmenší viditelná šířka v mapových jednotkách (maximální přiblížení).
export const MIN_WIDTH = 3;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Největší šířka viewBoxu: pohled se celý vejde do čtverce mapy. */
export function maxWidth(size, aspect) {
  return Math.min(size, size * aspect);
}

/** Výchozí pohled: celý box (např. všechny zastávky) na střed, doplněný na poměr stran plátna a oříznutý na mapu. */
export function fitViewBox(box, size, aspect) {
  const width = Math.max(box.width, box.height * aspect);
  const height = width / aspect;
  return clampViewBox(
    { x: box.x + box.width / 2 - width / 2, y: box.y + box.height / 2 - height / 2, width, height },
    size,
    aspect,
  );
}

/** Celý viewBox posune/zmenší tak, aby ležel ve čtverci 0..size a měl poměr stran `aspect`. Střed drží. */
export function clampViewBox(vb, size, aspect) {
  const width = clamp(vb.width, MIN_WIDTH, maxWidth(size, aspect));
  const height = width / aspect;
  const cx = vb.x + vb.width / 2;
  const cy = vb.y + vb.height / 2;
  return {
    x: clamp(cx - width / 2, 0, size - width),
    y: clamp(cy - height / 2, 0, size - height),
    width,
    height,
  };
}

/**
 * Přiblíží/oddálí viewBox faktorem k (k < 1 = přiblížení) tak, aby mapový bod `anchor`
 * zůstal pod stejným místem obrazovky. `screenAnchor` je stejné místo obrazovky převedené
 * do mapových souřadnic původního viewBoxu (u kolečka je to totéž co anchor, u pinch gesta
 * se prsty mezitím posunou). Výsledek je oříznutý na mapu.
 */
export function zoomViewBox(vb, k, anchor, screenAnchor, size, aspect) {
  const width = clamp(vb.width * k, MIN_WIDTH, maxWidth(size, aspect));
  const f = width / vb.width;
  const x = anchor.x - (screenAnchor.x - vb.x) * f;
  const y = anchor.y - (screenAnchor.y - vb.y) * f;
  // clampViewBox drží střed, proto mu předáme už hotový (posunutý) viewBox
  return clampViewBox({ x, y, width, height: width / aspect }, size, aspect);
}

export function panViewBox(vb, dx, dy, size, aspect) {
  return clampViewBox({ ...vb, x: vb.x - dx, y: vb.y - dy }, size, aspect);
}
