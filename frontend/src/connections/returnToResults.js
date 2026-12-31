// Starší odkazy #cesta-… vždy otevíraly mezizastávky.
export function resultTarget(hash) {
  const match = hash.match(/^#cesta-(-?\d+)(-sbaleno)?$/);
  if (!match) return null;
  return { id: "cesta-" + match[1], expanded: match[2] ? [] : [Number(match[1])] };
}

// Když předchozí položka patří stejnému dotazu, obnoví i ostatní karty a pozici.
// Pro sdílený detail, novou kartu a prohlížeče bez Navigation API zůstává běžný odkaz.
export function returnToResults(event) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const nav = window.navigation;
  if (!nav?.canGoBack) return;
  const previous = nav.entries()[nav.currentEntry.index - 1]?.url;
  if (!previous) return;
  const source = new URL(previous);
  const target = new URL(event.currentTarget.href);
  if (source.origin !== target.origin || source.pathname !== "/spojeni") return;
  for (const key of ["from", "to", "date", "time"]) {
    if (source.searchParams.get(key) !== target.searchParams.get(key)) return;
  }
  event.preventDefault();
  window.history.back();
}
