/** Barevné trasy linek MHD. */
export default function LinesLayer({ routes }) {
  return routes.map((route) => (
    <path
      key={route.number}
      className="map-line"
      d={route.path}
      stroke={route.color}
      aria-label={`Linka ${route.number}: ${route.name}`}
    />
  ));
}
