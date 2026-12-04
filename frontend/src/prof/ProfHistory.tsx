import { formatDate } from "../clinic/format";
import { HISTORY_LABEL } from "./format";
import type { HistoryEvent } from "./types";

const ROLE_LABEL: Record<string, string> = { super_admin: "Super Admin", admin: "Clinic Admin", doctor: "Doctor", nurse: "Nurse" };

/** Who did what, in which role, when, and why (rejection / suspension reasons stay visible). */
export default function ProfHistory({ items, labels = HISTORY_LABEL }: { items: HistoryEvent[]; labels?: Record<string, string> }) {
  if (!items.length) return <p className="queue-description">No history yet.</p>;
  return (
    <ol className="history-list">
      {items.map((h) => (
        <li key={h.id}>
          <div className="history-head">
            <strong>{labels[h.event] ?? h.event}</strong>
            <span className="cell-sub">
              {formatDate(h.changed_at)}
              {h.by ? ` · ${h.by}` : ""}
              {h.by_role ? ` (${ROLE_LABEL[h.by_role] ?? h.by_role})` : ""}
            </span>
          </div>
          {h.reason && <blockquote className="history-reason">{h.reason}</blockquote>}
        </li>
      ))}
    </ol>
  );
}
