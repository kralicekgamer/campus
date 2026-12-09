/** Budovy: ploché polygony, jedna cesta za všechny domy (malý DOM, rychlý zoom). */
export default function Buildings({ buildings }) {
  return <path className="map-building" d={buildings.map((b) => `M${b.points.join("L")}Z`).join("")} />;
}
