/** Ulice: lomené čáry, šířka podle typu (main / street) v map.css. */
export default function Roads({ roads }) {
  return roads.map((r, i) => <polyline key={i} className={`map-road map-road--${r.type}`} points={r.points.join(" ")} />);
}
