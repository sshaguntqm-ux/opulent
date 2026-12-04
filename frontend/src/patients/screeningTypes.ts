export type AnswerType = "yes_no" | "single" | "multiple" | "text" | "date" | "number";

export interface RiskRule {
  operator: "equals" | "not_equals" | "contains" | "gt" | "gte" | "lt" | "lte" | "any";
  value?: string | number;
  severity: "info" | "moderate" | "high";
  message: string;
  requires_review?: boolean;
}

export interface Question {
  id: string;
  category: string;
  question_text: string;
  help_text: string | null;
  answer_type: AnswerType;
  options: string[];
  required: boolean;
  active: boolean;
  sort_order: number;
  treatment_types: string[];
  risk_rules?: RiskRule[];
}

export interface MyScreening {
  status: string;
  questions: Question[];
  answers: Record<string, unknown>;
  can_edit: boolean;
  has_questions: boolean;
  info_requested: string | null;
  current_submitted_at: string | null;
  history: { id: string; submitted_at: string; decision: string | null; reviewed_at: string | null; info_requested: string | null }[];
}

export interface ReviewItem {
  id: string;
  patient_id: string;
  patient_name: string;
  submitted_at: string;
  status: string;
  flags: number;
  high_flags: number;
  decision: string | null;
  reviewed_at: string | null;
}

export interface ReviewDetail {
  id: string;
  patient: { id: string; given_name: string; family_name: string; medical_record_number: string };
  submitted_at: string;
  is_latest: boolean;
  status: string;
  categories: { category: string; items: { id: string; question_text: string; answer_type: string; answer: unknown; flagged: boolean }[] }[];
  flags: { id: string; source: string; severity: string; message: string; requires_review: boolean }[];
  reviews: { id: string; doctor: string | null; decision: string; clinical_notes: string; identified_risks: string | null; follow_up: string | null; info_requested: string | null; reviewed_at: string }[];
  other_submissions: { id: string; submitted_at: string; decision: string | null }[];
  intake: {
    medical_history: Record<string, unknown>;
    conditions: { id: string; condition_name: string; clinical_status: string }[];
    allergies: { id: string; substance: string; reaction: string | null; severity: string | null }[];
    medications: { id: string; medication_name: string; dose: string | null; frequency: string | null }[];
  };
}

export interface ConsentFormView {
  document_id: string;
  code: string;
  title: string;
  version: number;
  body: string | null;
  published_at: string;
  treatment_types: string[];
  status: string;
  previously_accepted_version: number | null;
}

export interface MyConsents {
  overall_status: string;
  forms: ConsentFormView[];
  history: { id: string; title: string; version: number; status: string; recorded_at: string; signed_by_name: string | null }[];
}

export interface AdminConsentForm {
  code: string;
  title: string;
  current_version: number;
  status: "active" | "inactive";
  treatment_types: string[];
  published_at: string;
  needs_reconsent: number;
  accepted_current: number;
  versions: { id: string; version: number; title: string; published_at: string; retired_at: string | null; accepted: number }[];
}
