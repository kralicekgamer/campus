/*
 * Společná perspektiva 2.5D světa: díváme se zprava shora, takže hloubka na obrazovce
 * vede doprava nahoru. Světlo dopadá zleva shora: horní plochy jsou nejsvětlejší, pravé boky nejtmavší.
 */
export const SLOPE = -0.524;

const n = (value) => +value.toFixed(3);

/** Čelní obdélník; y je spodní hrana. */
export const frontFace = (x, y, w, h) => `M${n(x)} ${n(y)}v${n(-h)}h${n(w)}v${n(h)}Z`;
/** Horní plocha kvádru. */
export const topFace = (x, y, w, h, d) =>
  `M${n(x)} ${n(y - h)}l${n(d)} ${n(d * SLOPE)}h${n(w)}l${n(-d)} ${n(-d * SLOPE)}Z`;
/** Pravý bok kvádru. */
export const sideFace = (x, y, w, h, d) => `M${n(x + w)} ${n(y)}v${n(-h)}l${n(d)} ${n(d * SLOPE)}v${n(h)}Z`;
/** Výřez v pravém boku: a..b je poloha v hloubce 0..1, top/height svisle. */
export const sidePatch = (edgeX, d, a, b, top, height) =>
  `M${n(edgeX + d * a)} ${n(top + d * a * SLOPE)}L${n(edgeX + d * b)} ${n(top + d * b * SLOPE)}v${n(height)}L${n(edgeX + d * a)} ${n(top + height + d * a * SLOPE)}Z`;
