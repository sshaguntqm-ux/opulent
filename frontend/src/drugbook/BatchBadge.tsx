import { BATCH_CLASS, BATCH_LABEL } from "./format";
import type { BatchStatus } from "./types";

export default function BatchBadge({ status }: { status: BatchStatus }) {
  return <span className={`status-badge ${BATCH_CLASS[status] ?? "status-upcoming"}`}>{BATCH_LABEL[status] ?? status}</span>;
}
