/** Panel přepínačů vrstev (pravý dolní roh). */
export default function LayerControl({ layers, visible, onToggle }) {
  return (
    <fieldset className="layer-control">
      <legend>Vrstvy</legend>
      {layers.map((layer) => (
        <label key={layer.id} className="layer-control__item">
          <input
            type="checkbox"
            role="switch"
            disabled={layer.mock}
            checked={visible[layer.id]}
            onChange={() => onToggle(layer.id)}
          />
          <span className="layer-control__switch" aria-hidden="true" />
          <span>
            {layer.label}
            {layer.mock && <small> (připravujeme)</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
