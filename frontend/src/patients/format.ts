export const PROFILE_LABEL: Record<string, string> = { invited: "Invited", not_started: "Not started", draft: "Draft", submitted: "Submitted" };
export const SCREENING_LABEL: Record<string, string> = {
  not_started: "Not started", in_progress: "In progress", submitted: "Submitted", under_review: "Under review",
  review_required: "Review required", cleared: "Cleared", not_suitable: "Not suitable",
};
export const CONSENT_LABEL: Record<string, string> = { not_provided: "Not provided", pending: "Pending", accepted: "Accepted", declined: "Declined", reconsent_required: "Re-consent required" };
export const QUEUE_LABEL: Record<string, string> = { waiting: "Waiting", offered: "Offered", assigned: "Assigned", in_consultation: "In consultation", completed: "Consultation completed", cancelled: "Cancelled" };
export const TREATMENT_LABEL: Record<string, string> = { not_started: "Not started", cleared_for_treatment: "Cleared for treatment", in_consultation: "In consultation" };
export const GENDER_OPTIONS = [
  { value: "female", label: "Female" }, { value: "male", label: "Male" }, { value: "intersex", label: "Intersex" }, { value: "unknown", label: "Prefer not to say" },
];
export const genderLabel = (v: string | null | undefined) => GENDER_OPTIONS.find((g) => g.value === v)?.label ?? v ?? "—";
export const ASSIGNMENT_LABEL: Record<string, string> = { active: "Active", transferred: "Replaced", completed: "Completed", cancelled: "Cancelled" };
export const DECISION_LABEL: Record<string, string> = { suitable: "Suitable for Treatment", further_assessment: "Requires Further Assessment", not_suitable: "Not Suitable for Treatment" };
export const SEVERITY_LABEL: Record<string, string> = { info: "Note", moderate: "Moderate", high: "High" };
export const CONSENT_RECORD_LABEL: Record<string, string> = { accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn", superseded: "Superseded" };
