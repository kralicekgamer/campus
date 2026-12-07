/** Silnice: rovné úsečky mezi uzly, ostré zlomy (bez zaoblení). */
export default function Roads({ roads }) {
  const nodes = Object.fromEntries(roads.nodes.map((n) => [n.id, n]));
  return (
    <>
      {roads.edges.map((e) => {
        const a = nodes[e.from];
        const b = nodes[e.to];
        return (
          <line
            key={`${e.from}-${e.to}`}
            className={`map-road map-road--${e.type}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
          />
        );
      })}
    </>
  );
}
