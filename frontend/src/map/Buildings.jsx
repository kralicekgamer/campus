const SHADOW_OFFSET = 0.18; // stín posunutý doprava dolů = dojem výšky

/**
 * Budovy: stín (jedna cesta za všechny domy, ať je DOM malý) + polygony domů.
 * Domy při načtení "vyrostou" postupně od středu mapy (zpoždění v --d, animace v map.css).
 */
export default function Buildings({ buildings, size }) {
  const c = size / 2;
  const shadow = buildings.map((b) => `M${b.points.join("L")}Z`).join("");
  return (
    <>
      <path className="map-building-shadow" d={shadow} transform={`translate(${SHADOW_OFFSET} ${SHADOW_OFFSET})`} />
      {buildings.map((b) => {
        const [x, y] = b.points[0];
        const delay = (Math.hypot(x - c, y - c) / c) * 0.9; // s, nejdál od středu ~0.9 s
        return <polygon key={b.id} className="map-building" points={b.points.join(" ")} style={{ "--d": `${delay.toFixed(2)}s` }} />;
      })}
    </>
  );
}
