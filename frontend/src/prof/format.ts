import type { ProfStatus } from "./types";

export const PROF_STATUS_LABEL: Record<ProfStatus, string> = {
  invited: "Invited",
  profile_incomplete: "Profile Incomplete",
  pending_verification: "Pending Verification",
  verified: "Verified",
  rejected: "Rejected",
  suspended: "Suspended",
  inactive: "Inactive",
};

export const ACCOUNT_LABEL: Record<string, string> = {
  invited: "Invited",
  active: "Active",
  suspended: "Suspended",
  locked: "Inactive",
  closed: "Inactive",
};

export const accountLabel = (s: string) => ACCOUNT_LABEL[s] ?? s;

export const VERIFICATION_LABEL: Record<string, string> = {
  incomplete: "Not submitted",
  pending_verification: "Pending",
  verified: "Verified",
  rejected: "Rejected",
};

export const DOC_TYPE_LABEL: Record<string, string> = {
  qualification: "Qualification Certificate",
  registration_licence: "Registration Certificate",
  additional_certificate: "Additional Professional Certificate",
  other: "Other Supporting Document",
};

export const docLabel = (t: string) => DOC_TYPE_LABEL[t] ?? t;

export const HISTORY_LABEL: Record<string, string> = {
  submitted: "Submitted for verification",
  resubmitted: "Resubmitted for verification",
  approved: "Verified",
  rejected: "Rejected",
  suspended: "Account suspended",
  reactivated: "Account reactivated",
};
