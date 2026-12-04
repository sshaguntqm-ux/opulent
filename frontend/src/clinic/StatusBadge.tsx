import { statusLabel } from "./format";

const CLASS: Record<string, string> = {
  approved: "status-completed",
  pending_approval: "status-pending",
  profile_incomplete: "status-upcoming",
  rejected: "status-rejected",
  suspended: "status-suspended",
};

export default function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge ${CLASS[status] ?? "status-upcoming"}`}>{statusLabel(status)}</span>;
}
