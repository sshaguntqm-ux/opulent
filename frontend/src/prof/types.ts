/** Shapes of the Doctor/Nurse management and verification APIs. */

export type Profession = "doctor" | "nurse";
export type ProfStatus = "invited" | "profile_incomplete" | "pending_verification" | "verified" | "rejected" | "suspended" | "inactive";
export type Verification = "incomplete" | "pending_verification" | "verified" | "rejected";

export interface HistoryEvent {
  id: string;
  event: string;
  reason: string | null;
  changed_at: string;
  by?: string | null;
  /** Role of whoever acted: super_admin, admin, or null for the professional's own submission. */
  by_role?: string | null;
}

/** What is known about an uploaded file (never its storage name or path). */
export interface FileInfo {
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_at: string | null;
}

export interface StaffListItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Profession;
  account_status: string;
  verification_status: Verification;
  status: ProfStatus;
  profile_id: string | null;
  created_at: string;
}

export interface StaffList {
  total: number;
  page: number;
  limit: number;
  items: StaffListItem[];
}

export interface ProfessionalDetails {
  qualification: string | null;
  specialization: string | null;
  designation: string | null;
  registration_number: string | null;
  registration_body: string | null;
  registration_country: string | null;
  registration_year: number | null;
  years_of_experience: number | null;
  previous_employment: string | null;
  bio?: string | null;
}

export interface StaffDetail {
  id: string;
  role: Profession;
  clinic_name: string;
  personal: { given_name: string; family_name: string; email: string; phone: string | null; date_of_birth: string | null };
  account_status: string;
  verification_status: Verification;
  status: ProfStatus;
  created_at: string;
  last_login_at: string | null;
  submitted_at: string | null;
  rejection_reason: string | null;
  suspension_reason: string | null;
  professional: ProfessionalDetails | null;
  documents: (FileInfo & { id: string; credential_type: string; has_file: boolean; download_url: string | null })[];
  history: HistoryEvent[];
  profile_id: string | null;
  actions: { approve: boolean; reject: boolean };
  can_resend_invitation: boolean;
  can_deactivate: boolean;
  can_activate: boolean;
}

// ---- the professional's own profile (GET /professional-profile/me)

export interface OwnDocument extends FileInfo {
  id: string;
  credential_type: string;
  issuer: string | null;
  credential_number: string | null;
  has_file: boolean;
  verification_status: string;
}

export interface OwnProfile {
  profession: Profession;
  status: Verification;
  account_status: string;
  display_status: ProfStatus;
  rejection_reason: string | null;
  suspension_reason: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  personal: { name: string; email: string; phone: string | null; date_of_birth: string | null };
  clinic: { id: string; name: string; approval_status: string } | null;
  can_access_clinical: boolean;
  profile: {
    registration_body: string | null;
    registration_number: string | null;
    registration_country: string | null;
    specialty: string | null;
    qualification: string | null;
    designation: string | null;
    years_of_experience: number | null;
    registration_year: number | null;
    previous_employment: string | null;
    bio: string | null;
  };
  documents: OwnDocument[];
  history: HistoryEvent[];
  required: { fields: string[]; documents: string[] };
  missing: { fields: string[]; documents: string[] };
  can_edit: boolean;
}

// ---- Super Admin verification

export interface VerificationActions {
  approve: boolean;
  reject: boolean;
  suspend: boolean;
  reactivate: boolean;
}

export interface VerificationItem {
  id: string;
  profession: Profession;
  name: string;
  email: string;
  clinic_name: string | null;
  specialization: string | null;
  qualification: string | null;
  registration_number: string | null;
  submitted_at: string;
  verification_status: Verification;
  account_status: string;
  status: ProfStatus;
  actions: VerificationActions;
}

export interface VerificationList {
  total: number;
  page: number;
  limit: number;
  counts: Record<string, number>;
  items: VerificationItem[];
}

export interface VerificationDetail {
  id: string;
  profession: Profession;
  status: ProfStatus;
  verification_status: Verification;
  account_status: string;
  submitted_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  suspension_reason: string | null;
  suspended_at: string | null;
  personal: { name: string; email: string; phone: string | null; date_of_birth: string | null; registered_at: string };
  professional: ProfessionalDetails;
  clinics: { id: string; name: string; approval_status: string; email: string | null; phone: string | null; location: string | null }[];
  documents: (FileInfo & { id: string; credential_type: string; issuer: string | null; credential_number: string | null; verification_status: string; has_file: boolean; download_url: string | null })[];
  actions: VerificationActions;
}

export interface VerificationHistoryItem {
  id: string;
  event: string;
  previous_status: string | null;
  new_status: string;
  previous_account_status: string | null;
  new_account_status: string | null;
  reason: string | null;
  changed_at: string;
  by: string | null;
  by_role: string | null;
  notified: boolean;
  notify_failed: boolean;
}
