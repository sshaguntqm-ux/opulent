/** Response shapes of GET /dashboard/<role> (see backend dashboard.service.ts). */

export interface PersonRef {
  id: string;
  given_name: string;
  family_name: string;
  medical_record_number?: string;
}

export interface Counts {
  active: number;
  invited: number;
  other: number;
  total: number;
}

export interface SuperAdminDashboard {
  totals: { organisations: number; clinics: number; super_admins: number; admins: number; doctors: number; nurses: number; patients: number };
  organisations: { id: string; name: string; type: string; status: string; clinics: number; admins: number; doctors: number; nurses: number; patients: number }[];
  recent_activity: { action: string; entity_type: string; occurred_at: string; actor: string | null }[];
}

export interface AdminDashboard {
  totals: { doctors: number; nurses: number; patients: number; active_staff: number; invited_staff: number; pending_professional_approvals: number };
  clinics: {
    clinic: { id: string; name: string; status: string; organisation: { name: string } };
    doctors: Counts;
    nurses: Counts;
    patients: Counts;
    pending_professional_approvals: number;
    activity_last_30_days: { appointments: number; prescriptions: number; treatment_sessions: number };
  }[];
}

export interface AppointmentRow {
  id: string;
  appointment_type: string | null;
  scheduled_start: string | null;
  status: string;
  patients?: { given_name: string; family_name: string };
}

export interface DoctorDashboard {
  assigned_patients: { total: number; items: (PersonRef & { assigned_at: string })[] };
  appointments: { by_status: Record<string, number>; upcoming: AppointmentRow[] };
  prescriptions: { by_status: Record<string, number>; recent: { id: string; status: string; created_at: string; patient: PersonRef; items: number }[] };
  treatment_plans: { by_status: Record<string, number>; open: { id: string; plan_name: string | null; status: string; patients: PersonRef }[] };
  clinical_activity: { my_queue: { id: string; priority: string; queue_status: string; queued_at: string; patients: PersonRef }[]; waiting_in_clinic_queue: number };
}

export interface NurseDashboard {
  assigned_patients: { total: number; items: PersonRef[] };
  nursing_tasks: { my_open_sessions: number; unassigned_planned_in_clinic: number };
  treatment_sessions: { by_status: Record<string, number>; open: { id: string; status: string; started_at: string | null; patient: PersonRef }[] };
  medication_administration: { entries_last_7_days: number; recent: { id: string; event_type: string; quantity_delta: string; unit: string; occurred_at: string }[] };
}

export interface PatientDashboard {
  profile: { medical_record_number: string; name: string };
  onboarding: { completed: boolean; next_step: string };
  medical_history: { status: string | null; summary: string | null };
  allergies: { id: string; substance: string; severity: string | null }[];
  conditions: { id: string; condition_name: string; clinical_status: string }[];
  medications: { id: string; medication_name: string; dose: string | null; frequency: string | null }[];
  prescriptions: { id: string; status: string; prescribed_at: string | null; prescription_items: { medication_name: string; dose: string | null }[] }[];
  appointments: { by_status: Record<string, number>; upcoming: AppointmentRow[] };
  medical_reports: { total: number; recent: { id: string; document_type: string; original_name: string; uploaded_at: string }[] };
}
