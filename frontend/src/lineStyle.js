export const TYPE_LABELS = { metro: "Metro", bus: "Autobus", tram: "Tramvaj", train: "Vlak" };

export function typeLabel(type) {
  return TYPE_LABELS[type] ?? type;
}

// Dark text on light line colours (e.g. yellow), white text on dark ones.
export function textColorFor(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!match) return "var(--tda-white)";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "var(--tda-black)" : "var(--tda-white)";
}
