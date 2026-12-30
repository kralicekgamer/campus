// Per-character normalization keeps indexes aligned with the original name (needed for highlighting).
function normalizeChars(text) {
  return [...text].map(
    (c) =>
      c
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase() || c,
  );
}

export function normalize(text) {
  return normalizeChars(text).join("");
}

function tokens(query) {
  return normalize(query).split(/\s+/).filter(Boolean);
}

// Returns null when the name does not match, otherwise a rank (lower = better).
function rank(name, query, words) {
  const n = normalize(name);
  if (!words.every((w) => n.includes(w))) return null;
  if (n.startsWith(normalize(query.trim()))) return 0;
  const starts = n.split(/\s+/);
  if (words.every((w) => starts.some((s) => s.startsWith(w)))) return 1;
  return 2;
}

/** Every query word must appear anywhere in the full name; case and diacritics are ignored. */
export function searchStops(stops, query) {
  const words = tokens(query);
  if (words.length === 0) return stops;
  return stops
    .map((stop, index) => ({ stop, index, rank: rank(stop.name, query, words) }))
    .filter((r) => r.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((r) => r.stop);
}

/** Splits name into [{text, match}] parts for highlighting the matched query words. */
export function highlightParts(name, query) {
  const chars = [...name];
  const n = normalizeChars(name).join("");
  const marked = new Array(chars.length).fill(false);
  for (const w of tokens(query)) {
    const at = n.indexOf(w);
    if (at >= 0) marked.fill(true, at, at + w.length);
  }
  const parts = [];
  chars.forEach((c, i) => {
    const last = parts[parts.length - 1];
    if (last && last.match === marked[i]) last.text += c;
    else parts.push({ text: c, match: marked[i] });
  });
  return parts;
}
