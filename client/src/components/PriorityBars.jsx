import { PRIORITY_LABELS } from "../lib/format.js";

export default function PriorityBars({ value }) {
  return (
    <span className="priority" title={`${PRIORITY_LABELS[value]} priority`}>
      <span className="bars" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`bar bar-${n} ${n <= value ? "on" : ""}`} />
        ))}
      </span>
      <span className="sr-only">{PRIORITY_LABELS[value]} priority</span>
    </span>
  );
}
