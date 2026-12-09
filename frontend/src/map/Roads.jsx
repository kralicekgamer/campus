/** Ulice: nejdřív obrysy všech ulic, pak výplně (hlavní třídy navrch), ať křižovatky splývají jako na skutečné mapě. */
export default function Roads({ roads }) {
  const ordered = [...roads].sort((a, b) => (a.type === "main") - (b.type === "main"));
  const draw = (layer) =>
    ordered.map((r, i) => <polyline key={`${layer}${i}`} className={`map-road map-road--${layer} map-road--${r.type}`} points={r.points.join(" ")} />);
  return (
    <>
      {draw("casing")}
      {draw("fill")}
    </>
  );
}
