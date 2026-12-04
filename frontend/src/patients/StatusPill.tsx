const GOOD = new Set(["submitted", "cleared", "accepted", "completed", "active", "cleared_for_treatment", "suitable"]);
const WARN = new Set(["draft", "in_progress", "pending", "waiting", "offered", "assigned", "review_required", "under_review", "further_assessment", "moderate", "reconsent_required", "invited", "in_consultation"]);
const BAD = new Set(["not_suitable", "declined", "cancelled", "locked", "suspended", "high"]);

/** One pill for every patient-related status, coloured by meaning with the shared status classes. */
export default function StatusPill({ value, labels }: { value: string | null; labels: Record<string, string> }) {
  if (!value) return <span className="cell-sub inline">—</span>;
  const cls = BAD.has(value) ? "status-rejected" : GOOD.has(value) ? "status-completed" : WARN.has(value) ? "status-pending" : "status-upcoming";
  return <span className={`status-badge ${cls}`}>{labels[value] ?? value}</span>;
}
