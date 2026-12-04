/** Shapes of the patient management APIs (/clinic-patients, /doctor/patients, /patient-profile/me). */

export type ProfileStatus = "invited" | "not_started" | "draft" | "submitted";
export type ScreeningStatus = "not_started" | "in_progress" | "submitted" | "review_required" | "cleared" | "not_suitable";
export type ConsentStatus = "not_provided" | "accepted" | "declined" | "reconsent_required";

export interface PatientListItem {
  id: string;
  medical_record_number: string;
  name: string;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  age: number | null;
  gender: string | null;
  account_status: string | null;
  profile_status: ProfileStatus;
  screening_status: ScreeningStatus;
  consent_status: ConsentStatus;
  assigned_doctor: { id: string; name: string | null; assigned_at: string } | null;
  queue_status: string | null;
  created_at: string;
}

export interface PatientList {
  total: number;
  page: number;
  limit: number;
  items: PatientListItem[];
}

export interface DoctorOption {
  id: string;
  name: string;
  email: string;
  specialization: string | null;
  qualification: string | null;
  active_patients: number;
}

export interface PatientBasics {
  id: string;
  medical_record_number: string;
  given_name: string;
  family_name: string;
  date_of_birth: string | null;
  sex_at_birth: string | null;
  gender_identity: string | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  state_region: string | null;
  postal_code: string | null;
  country_code: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relationship: string | null;
}

export interface Allergy { id: string; substance: string; reaction: string | null; severity: string | null; clinical_status: string; recorded_at: string }
export interface Condition { id: string; condition_name: string; clinical_status: string; onset_date: string | null; resolved_date: string | null; notes: string | null }
export interface Medication { id: string; medication_name: string; dose: string | null; route: string | null; frequency: string | null; start_date: string | null; end_date: string | null; status: string; source: string }
export interface PatientDocument { id: string; document_type: string; original_name: string; mime_type: string; size_bytes: number; uploaded_at: string }

export interface MedicalHistory {
  status: string | null;
  medical_history?: string;
  previous_treatments?: string;
  hospitalizations?: string;
  chronic_illnesses?: string;
  family_history?: string;
  other_information?: string;
  previous_surgeries?: { procedure: string; year?: number; notes?: string }[];
  no_known_allergies?: boolean;
  no_known_conditions?: boolean;
  no_current_medications?: boolean;
}

export interface Onboarding {
  completed: boolean;
  completed_at: string | null;
  steps: Record<string, boolean>;
  missing: string[];
  ready_to_complete: boolean;
}

/** GET /patient-profile/me */
export interface OwnPatient {
  patient: PatientBasics;
  clinics: { id: string; name: string }[];
  medical_history: MedicalHistory;
  allergies: Allergy[];
  conditions: Condition[];
  medications: Medication[];
  documents: PatientDocument[];
  onboarding: Onboarding;
}

/** GET /clinic-patients/:id and /doctor/patients/:id */
export interface PatientRecord extends OwnPatient {
  account: { user_id: string | null; status: string | null; last_login_at: string | null; registered_at: string };
  age: number | null;
  statuses: { profile: ProfileStatus; screening: ScreeningStatus; consent: ConsentStatus; queue: string | null };
  assigned_doctor: { id: string; name: string | null; assigned_at: string } | null;
  screenings: { id: string; name: string; type: string; version: number; outcome: string; score: string | null; completed_at: string; reviewed_at: string | null; reviewed_by: string | null }[];
  consents: { id: string; title: string; code: string; version: number; status: string; accepted_at: string | null; signed_by_name: string | null; recorded_at: string }[];
  assignments: { id: string; status: string; assigned_at: string; ended_at: string | null; reason: string | null; doctor: string | null; assigned_by: string | null }[];
  queue_entries: { id: string; queue_status: string; priority: string; reason: string | null; queued_at: string; assigned_at: string | null; completed_at: string | null }[];
  prescriptions: { id: string; status: string; prescribed_at: string | null; external_status: string | null; items: { medication_name: string; dose: string | null; frequency: string | null; duration: string | null }[] }[];
  can_deactivate?: boolean;
  can_activate?: boolean;
  can_resend_invitation?: boolean;
}

export interface DoctorPatientItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  age: number | null;
  medical_history: string[];
  profile_completed: boolean;
  screening_status: ScreeningStatus;
  consent_status: ConsentStatus;
  queue_status: string | null;
  treatment_status: string;
  assigned_at: string;
}
