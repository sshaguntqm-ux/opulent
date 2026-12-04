import { PROF_STATUS_LABEL } from "./format";
import type { ProfStatus } from "./types";

const CLASS: Record<ProfStatus, string> = {
  invited: "status-upcoming",
  profile_incomplete: "status-upcoming",
  pending_verification: "status-pending",
  verified: "status-completed",
  rejected: "status-rejected",
  suspended: "status-suspended",
  inactive: "status-upcoming",
};

export default function ProfStatusBadge({ status }: { status: ProfStatus }) {
  return <span className={`status-badge ${CLASS[status] ?? "status-upcoming"}`}>{PROF_STATUS_LABEL[status] ?? status}</span>;
}

