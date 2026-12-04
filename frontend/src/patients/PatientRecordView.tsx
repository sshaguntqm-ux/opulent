import { useState } from "react";
import { downloadFile, saveBlob } from "../api/client";
import DocumentPreview from "../clinic/DocumentPreview";
import { formatDate, formatDay, formatSize } from "../clinic/format";
import { KV, KVSection } from "../prof/KV";
import { ASSIGNMENT_LABEL, CONSENT_LABEL, PROFILE_LABEL, QUEUE_LABEL, SCREENING_LABEL, genderLabel } from "./format";
import StatusPill from "./StatusPill";
import type { PatientDocument, PatientRecord } from "./types";

const dash = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : String(v));

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="queue-description">{empty}</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Read-only patient record, used by the Clinic Admin and the assigned Doctor. Presentational. */
export default function PatientRecordView({ record: r, docPathBase }: { record: PatientRecord; docPathBase: string }) {
  const [preview, setPreview] = useState<PatientDocument | null>(null);
  const p = r.patient;
  const h = r.medical_history;
  const path = (d: PatientDocument) => `${docPathBase}/${d.id}/download`;
  const address = [p.address_line1, p.city, p.state_region, p.postal_code].filter(Boolean).join(", ");
  return (
    <>
      <KVSection title="Basic Information">
        <KV label="Full name" value={`${p.given_name} ${p.family_name}`} />
        <KV label="Medical record number" value={p.medical_record_number} />
        <KV label="Date of birth" value={p.date_of_birth ? `${formatDay(p.date_of_birth)}${r.age !== null ? ` (${r.age} years)` : ""}` : null} />
        <KV label="Gender" value={genderLabel(p.gender_identity ?? p.sex_at_birth)} />
        <KV label="Registered" value={formatDate(r.account.registered_at)} />
        <KV label="Last login" value={formatDate(r.account.last_login_at)} />
      </KVSection>

      <KVSection title="Contact Information">
        <KV label="Email" value={p.email} />
        <KV label="Contact number" value={p.phone} />
        <KV label="Address" value={address} wide />
        <KV label="Emergency contact" value={p.emergency_contact_name} />
        <KV label="Emergency contact number" value={p.emergency_contact_phone} />
        <KV label="Relationship" value={p.emergency_contact_relationship} />
      </KVSection>

      <KVSection title="Status Overview" hint="Derived from the patient's records. A Doctor's review decides suitability.">
        <KV label="Profile" value={<StatusPill value={r.statuses.profile} labels={PROFILE_LABEL} />} />
        <KV label="Screening" value={<StatusPill value={r.statuses.screening} labels={SCREENING_LABEL} />} />
        <KV label="Consent" value={<StatusPill value={r.statuses.consent} labels={CONSENT_LABEL} />} />
        <KV label="Queue" value={r.statuses.queue ? <StatusPill value={r.statuses.queue} labels={QUEUE_LABEL} /> : "Not queued"} />
        <KV label="Assigned doctor" value={r.assigned_doctor?.name} />
        <KV label="Assigned since" value={r.assigned_doctor ? formatDate(r.assigned_doctor.assigned_at) : null} />
      </KVSection>

      <KVSection title="Medical History" hint="Reported by the patient">
        <KV label="Medical history" value={h.medical_history} wide />
        <KV label="Chronic illnesses" value={h.chronic_illnesses} wide />
        <KV label="Previous treatments" value={h.previous_treatments} wide />
        <KV label="Hospitalizations" value={h.hospitalizations} wide />
        <KV label="Family medical history" value={h.family_history} wide />
        <KV label="Other information" value={h.other_information} wide />
        <KV label="Previous surgeries" value={h.previous_surgeries?.length ? h.previous_surgeries.map((s) => `${s.procedure}${s.year ? ` (${s.year})` : ""}`).join("; ") : null} wide />
        <KV label="Intake status" value={h.status ? h.status : "Not started"} />
      </KVSection>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Conditions</h3></div></div>
        <Table head={["Condition", "Status", "Onset", "Notes"]} empty={h.no_known_conditions ? "The patient reports no known conditions." : "None recorded."}
          rows={r.conditions.map((c) => [c.condition_name, c.clinical_status, c.onset_date ? formatDay(c.onset_date) : "—", dash(c.notes)])} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Allergies</h3></div></div>
        <Table head={["Substance", "Reaction", "Severity"]} empty={h.no_known_allergies ? "The patient reports no known allergies." : "None recorded."}
          rows={r.allergies.map((a) => [a.substance, dash(a.reaction), dash(a.severity)])} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Current Medications</h3></div></div>
        <Table head={["Medication", "Dose", "Frequency", "Started", "Ended", "Status"]} empty={h.no_current_medications ? "The patient reports no current medications." : "None recorded."}
          rows={r.medications.map((m) => [m.medication_name, dash(m.dose), dash(m.frequency), m.start_date ? formatDay(m.start_date) : "—", m.end_date ? formatDay(m.end_date) : "—", m.status])} />
      </section>

      {r.documents.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Uploaded Documents</h3></div></div>
          <Table head={["Type", "File", "Uploaded", ""]} empty="" rows={r.documents.map((d) => [
            d.document_type.replace(/_/g, " "), <>{d.original_name}<small className="cell-sub">{formatSize(d.size_bytes)}</small></>, formatDate(d.uploaded_at),
            <span className="cell-actions" key={d.id}>
              <button type="button" className="secondary-button small" onClick={() => setPreview(d)}>View</button>
              <button type="button" className="secondary-button small" onClick={() => void downloadFile(path(d)).then(({ blob, filename }) => saveBlob(blob, filename))}>Download</button>
            </span>,
          ])} />
        </section>
      )}

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Screening Results</h3></div></div>
        <Table head={["Questionnaire", "Version", "Submitted", "Outcome", "Reviewed by"]} empty="No screening submitted yet."
          rows={r.screenings.map((s) => [s.name, `v${s.version}`, formatDate(s.completed_at), s.outcome.replace(/_/g, " "), s.reviewed_by ? `${s.reviewed_by} · ${formatDate(s.reviewed_at)}` : "Awaiting Doctor review"])} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Consent History</h3><p>Every acceptance is kept with the exact version accepted</p></div></div>
        <Table head={["Consent form", "Version", "Status", "Recorded", "Signed by"]} empty="No consent recorded yet."
          rows={r.consents.map((c) => [c.title, `v${c.version}`, c.status, formatDate(c.accepted_at ?? c.recorded_at), dash(c.signed_by_name)])} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Doctor Assignments</h3><p>Earlier assignments are never overwritten</p></div></div>
        <Table head={["Doctor", "Status", "Assigned", "Ended", "Assigned by", "Reason"]} empty="No doctor assigned yet."
          rows={r.assignments.map((a) => [a.doctor ?? "—", ASSIGNMENT_LABEL[a.status] ?? a.status, formatDate(a.assigned_at), a.ended_at ? formatDate(a.ended_at) : "—", dash(a.assigned_by), dash(a.reason)])} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Consultation Queue</h3></div></div>
        <Table head={["Status", "Priority", "Reason", "Queued", "Completed"]} empty="Never queued."
          rows={r.queue_entries.map((q) => [<StatusPill key={q.id} value={q.queue_status} labels={QUEUE_LABEL} />, q.priority, dash(q.reason), formatDate(q.queued_at), q.completed_at ? formatDate(q.completed_at) : "—"])} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Prescriptions</h3></div></div>
        <Table head={["Date", "Status", "Items"]} empty="No prescriptions."
          rows={r.prescriptions.map((x) => [x.prescribed_at ? formatDay(x.prescribed_at) : "Draft", x.status.replace(/_/g, " "), x.items.map((i) => `${i.medication_name}${i.dose ? ` ${i.dose}` : ""}`).join("; ") || "—"])} />
      </section>
      {preview && <DocumentPreview path={path(preview)} title={preview.original_name} onClose={() => setPreview(null)} />}
    </>
  );
}
