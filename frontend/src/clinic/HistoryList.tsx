import { EVENT_LABEL, formatDate, statusLabel } from "./format";
import type { HistoryItem } from "./types";

/** Every status change with who/when/why. Rejection and suspension reasons stay visible here. */
export default function HistoryList({ items }: { items: HistoryItem[] }) {
  if (!items.length) return <p className="queue-description">No history yet.</p>;
  return (
    <ol className="history-list">
      {items.map((h) => (
        <li key={h.id}>
          <div className="history-head">
            <strong>{EVENT_LABEL[h.event] ?? h.event}</strong>
            <span className="cell-sub">
              {formatDate(h.changed_at)}
              {h.by ? ` · ${h.by}` : ""}
            </span>
          </div>
          <div className="cell-sub">
            {h.previous_status && h.previous_status !== h.new_status ? `${statusLabel(h.previous_status)} → ` : ""}
            {statusLabel(h.new_status)}
            {h.notify_failed ? " · email not delivered" : ""}
          </div>
          {h.reason && <blockquote className="history-reason">{h.reason}</blockquote>}
        </li>
      ))}
    </ol>
  );
}
