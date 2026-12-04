/** Shapes returned by the clinic registration APIs (/clinic-onboarding and /platform/clinics). */

export type ClinicStatus = "profile_incomplete" | "pending_approval" | "approved" | "rejected" | "suspended";

export interface ClinicProfile {
  name: string | null;
  facility_type: string | null;
  registration_number: string | null;
  license_number: string | null;
  established_year: number | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address_line1: string | null;
  address_line2: string | null;
  country_code: string | null;
  state_region: string | null;
  city: string | null;
  district: string | null;
  postal_code: string | null;
  owner_name: string | null;
  owner_designation: string | null;
  owner_email: string | null;
  owner_phone: string | null;
  doctor_count: number | null;
  nurse_count: number | null;
  bed_count: number | null;
  departments: string[] | null;
  description: string | null;
}

export interface ClinicDocument {
  id: string;
  document_type: string;
  label: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  verification_status: string;
  uploaded_at: string;
  superseded: boolean;
}

export interface DocumentTypeInfo {
  type: string;
  label: string;
  required: boolean;
  multiple: boolean;
}

export interface HistoryItem {
  id: string;
  event: string;
  previous_status: string | null;
  new_status: string;
  reason: string | null;
  changed_at: string;
  by: string | null;
  notified?: boolean;
  notify_failed?: boolean;
}

interface ApplicationBase {
  id: string;
  approval_status: ClinicStatus;
  submitted_at: string | null;
  reviewed_at: string | null;
  status_changed_at: string | null;
  /** Why the clinic is currently rejected / suspended. */
  status_reason: string | null;
  profile: ClinicProfile;
  documents: ClinicDocument[];
  document_types: DocumentTypeInfo[];
  required_documents: string[];
  missing: { fields: string[]; documents: string[] };
  history: HistoryItem[];
}

/** GET /clinic-onboarding (the Admin's own clinic). */
export interface OnboardingView extends ApplicationBase {
  can_edit: boolean;
  /** Owner fields that were filled from the Admin's registration record (not typed in). */
  prefilled_fields?: string[];
}

/** GET /platform/clinics/:id (Super Admin). */
export interface ApplicationDetail extends ApplicationBase {
  created_at: string;
  admin: { name: string; email: string; phone: string | null; account_status: string } | null;
  actions: { approve: boolean; reject: boolean; suspend: boolean; reactivate: boolean };
}

export interface ApplicationListItem {
  id: string;
  organisation_name: string;
  facility_type: string | null;
  admin_name: string | null;
  email: string | null;
  phone: string | null;
  submitted_at: string | null;
  approval_status: ClinicStatus;
  created_at: string;
}

export interface ApplicationList {
  total: number;
  page: number;
  limit: number;
  counts: Record<string, number>;
  items: ApplicationListItem[];
}

export type Decision = "approve" | "reject" | "suspend" | "reactivate";
