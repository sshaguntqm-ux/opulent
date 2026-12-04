import { TREATMENT_CLASS, TREATMENT_LABEL } from "./format";

export default function TreatmentBadge({ status }: { status: string }) {
  return <span className={`status-badge ${TREATMENT_CLASS[status] ?? "status-upcoming"}`}>{TREATMENT_LABEL[status] ?? status}</span>;
}
