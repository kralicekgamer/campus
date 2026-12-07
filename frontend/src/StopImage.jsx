export default function StopImage({ stop }) {
  if (!stop.image_url) {
    return (
      <div className="stop-image stop-image--empty">
        <img src="/brand/crest-white.svg" alt="" />
      </div>
    );
  }
  return <img className="stop-image" src={stop.image_url} alt={`Zastávka ${stop.name}`} loading="lazy" />;
}
