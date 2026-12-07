/** Budovy: 2D polygony, bez interakce. */
export default function Buildings({ buildings }) {
  return (
    <>
      {buildings.map((b) => (
        <polygon
          key={b.id}
          className="map-building"
          points={b.points.map((p) => p.join(",")).join(" ")}
          style={b.color ? { fill: b.color } : undefined}
        >
          <title>{b.name}</title>
        </polygon>
      ))}
    </>
  );
}
