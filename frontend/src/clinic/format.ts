import type { ClinicStatus } from "./types";

export const FACILITY_TYPES = [
  { value: "clinic", label: "Clinic" },
  { value: "hospital", label: "Hospital" },
  { value: "diagnostic_centre", label: "Diagnostic centre" },
  { value: "nursing_home", label: "Nursing home" },
  { value: "pharmacy", label: "Pharmacy" },
  { value: "other", label: "Other" },
];

export const facilityLabel = (v: string | null) => FACILITY_TYPES.find((f) => f.value === v)?.label ?? v ?? "—";

export const STATUS_LABEL: Record<ClinicStatus, string> = {
  profile_incomplete: "Profile Incomplete",
  pending_approval: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const statusLabel = (s: string) => STATUS_LABEL[s as ClinicStatus] ?? s;

export const EVENT_LABEL: Record<string, string> = {
  registered: "Registered",
  submitted: "Submitted for approval",
  resubmitted: "Resubmitted for approval",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
  reactivated: "Reactivated",
  corrections_submitted: "Corrections submitted",
};

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const formatDay = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Client-side upload limits, mirroring the backend (which re-checks the real file content). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_EXTENSIONS = ["pdf", "jpg", "jpeg", "png"];

export function fileProblem(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.includes(ext)) return "Only PDF, JPG, JPEG and PNG files are allowed.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return `This file is too large (${formatSize(file.size)}). The maximum is 10 MB.`;
  return null;
}
