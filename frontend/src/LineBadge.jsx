import { textColorFor } from "./lineStyle";

// Round badge with the line designation in the line's colour (used on /linky and /linky/:id).
export default function LineBadge({ line, large = false }) {
  return (
    <span
      className={large ? "line-card__number line-card__number--large" : "line-card__number"}
      style={{ background: line.color, color: textColorFor(line.color) }}
      aria-label={`Linka ${line.number}`}
    >
      {line.number}
    </span>
  );
}
