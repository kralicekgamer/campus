/** Jednotně široké ulice: obrysy a výplně splývají na křižovatkách. */
export default function Roads({ roads }) {
  const draw = (layer) =>
    roads.map((r, i) => (
      <polyline key={`${layer}${i}`} className={`map-road map-road--${layer}`} points={r.points.join(" ")} />
    ));
  return (
    <>
      {draw("casing")}
      {draw("fill")}
    </>
  );
}
