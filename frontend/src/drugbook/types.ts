/** Shapes of the medicine / Drugbook / treatment APIs. */

export type BatchStatus = "available" | "low_stock" | "expired" | "quarantined" | "recalled" | "depleted";

export interface Medicine {
  id: string;
  name: string;
  generic_name: string | null;
  brand_name: string | null;
  category: string | null;
  description: string | null;
  strength: string | null;
  dosage_form: string | null;
  unit: string | null;
  route: string | null;
  manufacturer: string | null;
  storage_instructions: string | null;
  min_stock_level: number;
  reorder_level: number;
  active: boolean;
  controlled_medicine: boolean;
  total_available?: number;
  batches?: number;
  low_stock?: boolean;
  has_history?: boolean;
}

export interface MedicineOptions { categories: string[]; dosage_forms: string[]; routes: string[] }

export interface Batch {
  id: string;
  medicine_id: string;
  medicine: string;
  strength: string | null;
  dosage_form: string | null;
  batch_number: string;
  manufacturer: string | null;
  supplier: string | null;
  received_at: string | null;
  manufactured_on: string | null;
  expires_on: string;
  initial_quantity: number;
  current_quantity: number;
  available_quantity: number;
  unit: string | null;
  status: BatchStatus;
  unusable_reason: string | null;
  quarantine_reason: string | null;
  recall_reason: string | null;
  recalled_at: string | null;
}

export interface LedgerEntry {
  id: string;
  seq: number;
  occurred_at: string;
  recorded_at: string;
  medicine: string;
  strength: string | null;
  batch_id: string;
  batch_number: string;
  type: string;
  event_type: string;
  quantity_added: number;
  quantity_removed: number;
  balance_before: number;
  balance_after: number;
  unit: string;
  patient: string | null;
  patient_id: string | null;
  performed_by: string | null;
  performed_by_role: string | null;
  reference: string | null;
  reason: string | null;
  correction_of: string | null;
  reversed_by: string | null;
  hash: string;
}

export interface LedgerDetail {
  entry: LedgerEntry;
  history: (LedgerEntry & { role_in_history: "this" | "reversal" | "original" })[];
  full_hash: string;
  previous_hash: string | null;
  idempotency_key: string | null;
  administration: { id: string; treatment_id: string; quantity: number; administered_at: string } | null;
  can_reverse: boolean;
}

export interface Receipt {
  id: string;
  received_at: string;
  supplier: string | null;
  reference: string | null;
  received_by: string | null;
  notes: string | null;
  document: { name: string; mime: string | null; size: number | null } | null;
  items: { medicine: string; strength: string | null; batch_number: string; expires_on: string; quantity: number; unit: string; unit_cost: number | null }[];
}

export interface BatchDetail extends Batch {
  transactions: LedgerEntry[];
  recall: { id: string; reason: string; recall_date: string; supplier_notice: string | null; recalled_by: string | null; actions: { id: string; action: string; by: string | null; at: string }[] } | null;
}

export interface RecallReport {
  batch: Batch;
  summary: { medicine: string; batch_number: string; manufacturer: string | null; expires_on: string; received: number; remaining: number; total_used: number; patients_affected: number };
  items: { administration_id: string; patient_id: string; patient: string | null; medical_record_number: string | null; contact: string | null; medicine: string; batch_number: string; quantity: number; unit: string; administered_at: string; nurse: string | null; doctor: string | null; treatment: string | null }[];
}

export interface Dashboard {
  total_medicines: number;
  total_available_stock: number;
  low_stock_medicines: number;
  expiring_soon_batches: number;
  expired_batches: number;
  recalled_batches: number;
  quarantined_batches: number;
  recent_receipts: { id: string; received_at: string; supplier: string | null; reference: string | null; lines: number; quantity: number }[];
  recent_administrations: { id: string; administered_at: string; patient: string | null; medicine: string | null; quantity: number; unit: string }[];
}

export interface Report { title: string; columns: { key: string; label: string }[]; items: Record<string, unknown>[] }

export interface Integrity {
  chain: { ok: boolean; checked: number; issues: { entry_id: string | null; seq: number | null; problem: string }[] };
  reconciliation: { ok: boolean; batches_checked: number; entries_checked: number; balance_mismatches: { batch_id: string; medicine: string; batch_number: string; maintained: string; from_ledger: string; difference: string }[]; inconsistent_entries: string[] };
  checked_at: string;
}

export type TreatmentStatus = "draft" | "pending_approval" | "approved" | "rejected" | "active" | "completed" | "cancelled";

export interface TreatmentItem {
  id: string;
  treatment_name: string | null;
  treatment_type: string | null;
  treatment_date: string | null;
  status: TreatmentStatus;
  status_label: string;
  patient: { id: string; name: string; medical_record_number: string } | null;
  doctor: string | null;
  nurses: string[];
  medicines: number;
  approved_at: string | null;
  created_at: string;
}

export interface TreatmentDetail {
  id: string;
  status: TreatmentStatus;
  status_label: string;
  treatment_name: string | null;
  treatment_type: string | null;
  description: string | null;
  treatment_date: string | null;
  clinical_notes: string | null;
  instructions: string | null;
  status_reason: string | null;
  created_at: string;
  approved_at: string | null;
  patient: { id: string; name: string; medical_record_number: string; date_of_birth: string | null };
  doctor: { id: string; name: string | null; approved_at: string | null };
  medicines: { id: string; medication_id: string; name: string | null; strength: string | null; dosage_form: string | null; approved_quantity: number; administered_quantity: number; remaining_quantity: number; unit: string; route: string | null; instructions: string | null }[];
  administrations: { id: string; plan_medicine_id: string; medicine: string | null; batch_number: string | null; quantity: number; approved_quantity: number; remaining_quantity: number; unit: string; route: string | null; administered_at: string; nurse: string | null; nurse_id: string; observations: string | null; reaction: string | null; partial_reason: string | null; reversed: boolean; reversal_reason: string | null; corrects: string | null }[];
  sessions: { id: string; status: string; started_at: string | null; completed_at: string | null; observations: string | null; outcome: string | null }[];
  adverse_events: { id: string; severity: string | null; description: string; action_taken: string | null; reported_at: string; reported_by: string | null }[];
  history: { id: string; previous_status: string | null; new_status: string; by: string | null; role: string | null; reason: string | null; at: string }[];
  can: { edit: boolean; approve: boolean; reject: boolean; cancel: boolean; start: boolean; administer: boolean; complete: boolean; correct: boolean };
}

export interface AdministrationRow {
  id: string;
  administered_at: string;
  patient: string | null;
  patient_id: string;
  medicine: string | null;
  batch_number: string | null;
  quantity: number;
  unit: string;
  remaining: number;
  nurse: string | null;
  doctor: string | null;
  treatment_id: string;
  treatment: string | null;
  reversed: boolean;
  reaction: string | null;
}

export interface EligibleBatch { id: string; batch_number: string; expires_on: string; available: number; unit: string | null; status: BatchStatus; manufacturer: string | null }
export interface Paged<T> { total: number; page: number; limit: number; items: T[] }
