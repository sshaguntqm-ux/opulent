import { Fragment, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Search, Trash2 } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDate, formatDay } from "../clinic/format";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import FormTextArea from "../components/FormTextArea";
import Modal from "../components/Modal";
import Pager from "../components/Pager";
import ReasonModal from "../components/ReasonModal";
import { useToast } from "../components/toast-context";
import { newKey, qty, TREATMENT_LABEL } from "../drugbook/format";
import TreatmentBadge from "../drugbook/TreatmentBadge";
import type { EligibleBatch, Medicine, Paged, TreatmentDetail, TreatmentItem } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";
import ProfHistory from "../prof/ProfHistory";
import { KV, KVSection } from "../prof/KV";
import { ClipboardList, Calendar } from "lucide-react";

type Role = "admin" | "doctor" | "nurse" | "patient";
const PAGE = 10;

export function TreatmentTable({ items, role, onOpen }: { items: TreatmentItem[]; role: Role; onOpen: (t: TreatmentItem) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr>{role !== "patient" && <th>Patient</th>}<th>Treatment</th><th>Type</th><th>Date</th><th>Doctor</th><th>Nurse</th><th>Medicines</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {items.map((t) => (
            <tr key={t.id}>
              {role !== "patient" && <td>{t.patient?.name}<small className="cell-sub">{t.patient?.medical_record_number}</small></td>}
              <td><button type="button" className="link-button" onClick={() => onOpen(t)}>{t.treatment_name}</button></td>
              <td>{t.treatment_type ?? "—"}</td>
              <td>{t.treatment_date ? formatDay(t.treatment_date) : formatDay(t.created_at)}</td>
              <td>{t.doctor ?? "—"}</td>
              <td>{t.nurses.length ? t.nurses.join(", ") : "—"}</td>
              <td>{t.medicines}</td>
              <td><TreatmentBadge status={t.status} /></td>
              <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => onOpen(t)}>{role === "nurse" && (t.status === "approved" || t.status === "active") ? "Administer" : "View"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListPage({ base, role }: { base: string; role: Role }) {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(role === "nurse" ? "approved" : "");
  const [page, setPage] = useState(1);
  useEffect(() => { const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [searchInput]);
  const { data, error, loading } = useApi<Paged<TreatmentItem>>(`/treatments${qs({ search, status, page, limit: PAGE })}`);
  const title = role === "nurse" ? "Medicine Administration" : role === "patient" ? "My Treatments" : "Treatment Records";
  const text = role === "nurse" ? "Doctor-approved treatments ready for you to administer." : role === "doctor" ? "Treatments you have planned and approved for your patients." : role === "patient" ? "The treatments you have received." : "Treatment records of your clinic (read-only).";
  const statuses = role === "nurse" ? ["approved", "active", "completed"] : role === "patient" ? ["approved", "active", "completed"] : ["draft", "approved", "active", "completed", "rejected", "cancelled"];
  return (
    <>
      <div className="dashboard-welcome">
        <div><h1>{title}</h1><p>{text}</p></div>
        {role === "doctor" && <div className="page-actions"><Link to={`${base}/new`} className="primary-button button-link">New Treatment</Link></div>}
      </div>
      <section className="dashboard-panel">
        <div className="list-toolbar">
          {role !== "patient" && <div className="dashboard-search list-search"><Search size={18} /><input placeholder="Search by treatment or patient…" aria-label="Search treatments" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></div>}
          <select className="form-select" aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{TREATMENT_LABEL[s]}</option>)}</select>
        </div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No treatments match these filters.</p> : (
          <>
            <TreatmentTable items={data.items} role={role} onOpen={(t) => navigate(`${base}/${t.id}`)} />
            <Pager page={page} total={data.total} limit={data.limit} noun="treatment" loading={loading} onPage={setPage} />
          </>
        ))}
      </section>
    </>
  );
}

// -------------------------------------------------------------------------------------------- create (Doctor)

interface PlanLine { medication_id: string; approved_quantity: string; route: string; instructions: string }

function CreatePage({ base }: { base: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const patients = useApi<Paged<{ id: string; name: string }>>("/doctor/patients?limit=50");
  const meds = useApi<{ items: Medicine[] }>("/medicines/available");
  const [f, setF] = useState({ patient_id: "", treatment_name: "", treatment_type: "", description: "", treatment_date: new Date().toISOString().slice(0, 10), clinical_notes: "", instructions: "" });
  const [lines, setLines] = useState<PlanLine[]>([{ medication_id: "", approved_quantity: "", route: "", instructions: "" }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const setLine = (i: number, p: Partial<PlanLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  const save = async (approve: boolean) => {
    const e: Record<string, string> = {};
    if (!f.patient_id) e.patient_id = "Choose a patient.";
    if (f.treatment_name.trim().length < 3) e.treatment_name = "Enter the treatment name.";
    lines.forEach((l, i) => { if (!l.medication_id) e[`m${i}`] = "Choose a medicine."; if (!(Number(l.approved_quantity) > 0)) e[`q${i}`] = "Enter a quantity above zero."; });
    if (approve && lines.length === 0) e.lines = "Add at least one medicine before approving.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setMessage("");
    try {
      const { data, message: m } = await request<TreatmentDetail>("/treatments", { method: "POST", body: { ...f, treatment_type: f.treatment_type || undefined, description: f.description || undefined, clinical_notes: f.clinical_notes || undefined, instructions: f.instructions || undefined, approve, medicines: lines.map((l) => ({ medication_id: l.medication_id, approved_quantity: Number(l.approved_quantity), route: l.route || undefined, instructions: l.instructions || undefined })) } });
      toast.success(m);
      navigate(`${base}/${data.id}`);
    } catch (err) { setMessage(errorMessage(err)); setBusy(false); }
  };
  return (
    <>
      <div className="dashboard-welcome"><div><Link to={base} className="back-link"><ArrowLeft size={15} /> Back to Treatment Records</Link><h1>New Treatment</h1><p>Record the treatment plan and the medicines you approve. A Nurse then administers it and records what was actually given.</p></div></div>
      <form onSubmit={(e) => { e.preventDefault(); void save(false); }} noValidate>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Treatment</h3></div></div>
          <div className="form-grid">
            <FormSelect id="patient_id" label="Patient (your assigned patients)" value={f.patient_id} onChange={(v) => setF({ ...f, patient_id: v })} options={(patients.data?.items ?? []).map((p) => ({ value: p.id, label: p.name }))} error={errors.patient_id} placeholder="Select patient" />
            <FormField id="treatment_name" label="Treatment name" icon={ClipboardList} value={f.treatment_name} onChange={(v) => setF({ ...f, treatment_name: v })} error={errors.treatment_name} />
            <FormField id="treatment_type" label="Treatment type (optional)" icon={ClipboardList} value={f.treatment_type} onChange={(v) => setF({ ...f, treatment_type: v })} />
            <FormField id="treatment_date" label="Treatment date" icon={Calendar} type="date" value={f.treatment_date} onChange={(v) => setF({ ...f, treatment_date: v })} />
          </div>
          <FormTextArea id="description" label="Description (optional)" rows={2} value={f.description} onChange={(v) => setF({ ...f, description: v })} />
          <FormTextArea id="clinical_notes" label="Clinical notes (optional)" rows={3} value={f.clinical_notes} onChange={(v) => setF({ ...f, clinical_notes: v })} />
          <FormTextArea id="instructions" label="Treatment instructions for the Nurse (optional)" rows={3} value={f.instructions} onChange={(v) => setF({ ...f, instructions: v })} />
        </section>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Approved medicines</h3><p>The quantity you approve is the most a Nurse can administer</p></div></div>
          {lines.map((l, i) => {
            const m = meds.data?.items.find((x) => x.id === l.medication_id);
            return (
              <div className="rule-row" key={i}>
                <div className="form-group grow"><label htmlFor={`m${i}`}>Medicine</label>
                  <select id={`m${i}`} className={`form-select${errors[`m${i}`] ? " invalid" : ""}`} value={l.medication_id} onChange={(e) => setLine(i, { medication_id: e.target.value })}>
                    <option value="">Select medicine…</option>{meds.data?.items.map((x) => <option key={x.id} value={x.id}>{x.name}{x.strength ? ` ${x.strength}` : ""} ({qty(x.total_available ?? 0)} {x.unit} in stock)</option>)}
                  </select>
                  {errors[`m${i}`] && <span className="field-error" role="alert">{errors[`m${i}`]}</span>}
                </div>
                <FormField id={`q${i}`} label={`Quantity${m?.unit ? ` (${m.unit})` : ""}`} icon={ClipboardList} type="number" value={l.approved_quantity} onChange={(v) => setLine(i, { approved_quantity: v })} error={errors[`q${i}`]} />
                <FormField id={`r${i}`} label="Route (optional)" icon={ClipboardList} value={l.route || m?.route || ""} onChange={(v) => setLine(i, { route: v })} />
                {lines.length > 1 && <button type="button" className="icon-button danger" aria-label="Remove medicine" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}><Trash2 size={15} /></button>}
              </div>
            );
          })}
          <button type="button" className="secondary-button small" onClick={() => setLines((ls) => [...ls, { medication_id: "", approved_quantity: "", route: "", instructions: "" }])}><Plus size={14} /> Add medicine</button>
        </section>
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="menu-actions">
          <button type="submit" className="secondary-button" disabled={busy}>Save as draft</button>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void save(true)}>{busy ? "Saving…" : "Approve treatment"}</button>
        </div>
      </form>
    </>
  );
}

// -------------------------------------------------------------------------------------------- detail

type Act = "approve" | "reject" | "cancel" | "start" | "administer" | "complete" | { correct: string };

export function TreatmentDetailView({ data: t, role, onAct, back }: { data: TreatmentDetail; role: Role; onAct: (a: Act) => void; back: string }) {
  const staff = role !== "patient";
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={back} className="back-link"><ArrowLeft size={15} /> Back</Link>
          <h1>{t.treatment_name}</h1>
          <p><TreatmentBadge status={t.status} /> <span className="cell-sub inline">{t.treatment_type ?? ""}</span></p>
        </div>
        <div className="page-actions">
          {t.can.approve && <button type="button" className="primary-button" onClick={() => onAct("approve")}>Approve treatment</button>}
          {t.can.reject && <button type="button" className="secondary-button danger" onClick={() => onAct("reject")}>Reject</button>}
          {t.can.cancel && <button type="button" className="secondary-button danger" onClick={() => onAct("cancel")}>Cancel treatment</button>}
          {t.can.administer && <button type="button" className="primary-button" onClick={() => onAct("administer")}>Administer medicine</button>}
          {t.can.complete && <button type="button" className="secondary-button" onClick={() => onAct("complete")}>Complete treatment</button>}
        </div>
      </div>
      {t.status_reason && <div className="alert-panel alert-danger" role="status"><div><strong>{t.status === "rejected" ? "Rejection reason" : "Cancellation reason"}</strong><p className="reason-text">{t.status_reason}</p></div></div>}

      <KVSection title="Patient">
        <KV label="Name" value={t.patient.name} /><KV label="Medical record number" value={t.patient.medical_record_number} />{staff && <KV label="Date of birth" value={t.patient.date_of_birth ? formatDay(t.patient.date_of_birth) : null} />}
      </KVSection>
      <KVSection title="Treatment">
        <KV label="Treatment" value={t.treatment_name} /><KV label="Type" value={t.treatment_type} /><KV label="Treatment date" value={t.treatment_date ? formatDay(t.treatment_date) : null} /><KV label="Created" value={formatDate(t.created_at)} />
        <KV label="Description" value={t.description} wide />{staff && <KV label="Clinical notes" value={t.clinical_notes} wide />}<KV label="Instructions" value={t.instructions} wide />
      </KVSection>
      <KVSection title="Doctor Approval">
        <KV label="Approving Doctor" value={t.doctor.name} /><KV label="Approved on" value={t.approved_at ? formatDate(t.approved_at) : "Not approved yet"} />
      </KVSection>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Medicines</h3><p>Approved, administered and remaining quantities are kept separately</p></div></div>
        {t.medicines.length === 0 ? <p className="queue-description">No medicines are part of this treatment.</p> : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Medicine</th><th>Route</th><th>Approved</th><th>Administered</th><th>Remaining</th><th>Instructions</th></tr></thead>
              <tbody>{t.medicines.map((m) => <tr key={m.id}><td>{m.name}{m.strength && <small className="cell-sub">{m.strength}</small>}</td><td>{m.route ?? "—"}</td><td>{qty(m.approved_quantity)} {m.unit}</td><td>{qty(m.administered_quantity)} {m.unit}</td><td>{qty(m.remaining_quantity)} {m.unit}</td><td>{m.instructions ?? "—"}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Nurse Administration</h3><p>What was actually given, by whom, from which batch</p></div></div>
        {t.administrations.length === 0 ? <p className="queue-description">Nothing has been administered yet.</p> : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Date and time</th><th>Medicine</th>{staff && <th>Batch</th>}<th>Quantity</th><th>Remaining</th><th>Route</th><th>Nurse</th><th>Observations / reaction</th>{role === "nurse" || role === "admin" ? <th /> : null}</tr></thead>
              <tbody>
                {t.administrations.map((a) => (
                  <tr key={a.id} className={a.reversed ? "row-muted" : undefined}>
                    <td>{formatDate(a.administered_at)}{a.reversed && <small className="menu-tag">Corrected</small>}{a.corrects && <small className="menu-tag">Correction</small>}</td>
                    <td>{a.medicine}</td>{staff && <td className="mono">{a.batch_number ?? "—"}</td>}<td>{qty(a.quantity)} {a.unit}</td><td>{qty(a.remaining_quantity)} {a.unit}</td><td>{a.route ?? "—"}</td><td>{a.nurse}</td>
                    <td>{[a.observations, a.reaction ? `Reaction: ${a.reaction}` : null, a.partial_reason ? `Partial: ${a.partial_reason}` : null, a.reversal_reason ? `Corrected: ${a.reversal_reason}` : null].filter(Boolean).join(" · ") || "—"}</td>
                    {(role === "nurse" || role === "admin") && <td className="cell-actions">{t.can.correct && !a.reversed && <button type="button" className="secondary-button small" onClick={() => onAct({ correct: a.id })}>Correct</button>}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {t.adverse_events.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Adverse reactions</h3></div></div>
          <ul className="flag-list">{t.adverse_events.map((e) => <li key={e.id} className="flag flag-high"><strong>{(e.severity ?? "").replace("_", " ")}</strong> <span>{e.description}</span>{e.action_taken && <small className="cell-sub inline">Action: {e.action_taken}</small>}<small className="cell-sub inline">{formatDate(e.reported_at)} · {e.reported_by}</small></li>)}</ul>
        </section>
      )}
      {t.sessions.some((s) => s.observations || s.outcome) && (
        <KVSection title="Completion">{t.sessions.filter((s) => s.completed_at).map((s) => <Fragment key={s.id}><KV label="Completed" value={formatDate(s.completed_at)} /><KV label="Outcome" value={s.outcome} /><KV label="Observations" value={s.observations} wide /></Fragment>)}</KVSection>
      )}
      {staff && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Treatment history</h3><p>Every status change, with who made it</p></div></div>
          <ProfHistory items={t.history.map((h) => ({ id: h.id, event: h.new_status, reason: h.reason, changed_at: h.at, by: h.by, by_role: h.role }))} labels={TREATMENT_LABEL} />
        </section>
      )}
    </>
  );
}

// -------------------------------------------------------------------------------------------- nurse dialogs

function AdministerModal({ treatment, onClose, onDone }: { treatment: TreatmentDetail; onClose: () => void; onDone: (d: TreatmentDetail) => void }) {
  const toast = useToast();
  const open = treatment.medicines.filter((m) => m.remaining_quantity > 0);
  const [pm, setPm] = useState(open[0]?.id ?? "");
  const [batch, setBatch] = useState("");
  const [quantity, setQuantity] = useState("");
  const [route, setRoute] = useState("");
  const [when, setWhen] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16));
  const [obs, setObs] = useState("");
  const [reaction, setReaction] = useState("");
  const [partial, setPartial] = useState("");
  const [severity, setSeverity] = useState("");
  const [key] = useState(newKey); // one key per opened dialog: a double click can never record twice
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const line = open.find((m) => m.id === pm);
  const batches = useApi<{ items: EligibleBatch[] }>(line ? `/medicines/${line.medication_id}/batches/eligible` : null);
  const q = Number(quantity);
  const isPartial = !!line && q > 0 && q < line.remaining_quantity;

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!pm) e.pm = "Choose the medicine.";
    if (!batch) e.batch = "Choose the batch.";
    if (!(q > 0)) e.quantity = "Enter the quantity actually administered.";
    else if (line && q > line.remaining_quantity) e.quantity = `Only ${qty(line.remaining_quantity)} ${line.unit} remains of the approved quantity.`;
    else { const b = batches.data?.items.find((x) => x.id === batch); if (b && q > b.available) e.quantity = `Only ${qty(b.available)} is available in this batch.`; }
    if (isPartial && !partial.trim()) e.partial = "Give a reason for administering less than the remaining approved quantity.";
    if (reaction.trim() && !severity) e.severity = "Choose the severity of the reaction.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setMessage("");
    try {
      const body = { plan_medicine_id: pm, batch_id: batch, quantity: q, route: route || line?.route || undefined, administered_at: new Date(when).toISOString(), observations: obs.trim() || undefined, reaction: reaction.trim() || undefined, partial_reason: isPartial ? partial.trim() : undefined, idempotency_key: key, adverse_event: reaction.trim() && severity ? { severity, description: reaction.trim() } : undefined };
      const { data, message: m } = await request<{ detail: TreatmentDetail }>(`/treatments/${treatment.id}/administer`, { method: "POST", body });
      toast.success(m);
      onDone(data.detail);
    } catch (err) { setMessage(errorMessage(err)); setBusy(false); }
  };

  return (
    <Modal title="Administer medicine" onClose={onClose} wide>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <p className="cell-sub">Patient: <strong>{treatment.patient.name}</strong> · approved by {treatment.doctor.name}</p>
        <div className="form-grid">
          <FormSelect id="pm" label="Medicine" value={pm} onChange={(v) => { setPm(v); setBatch(""); }} error={errors.pm} options={open.map((m) => ({ value: m.id, label: `${m.name}${m.strength ? ` ${m.strength}` : ""} (${qty(m.remaining_quantity)} ${m.unit} remaining)` }))} placeholder="Select medicine" />
          <FormSelect id="batch" label="Batch (usable batches only, earliest expiry first)" value={batch} onChange={setBatch} error={errors.batch} placeholder={batches.data ? "Select batch" : "Loading batches…"}
            options={(batches.data?.items ?? []).map((b) => ({ value: b.id, label: `${b.batch_number} · exp ${formatDay(b.expires_on)} · ${qty(b.available)} ${b.unit ?? ""} available${b.status === "low_stock" ? " (low)" : ""}` }))} />
          <FormField id="quantity" label={`Quantity administered${line ? ` (${line.unit})` : ""}`} icon={ClipboardList} type="number" value={quantity} onChange={setQuantity} error={errors.quantity} />
          <FormField id="route" label="Route" icon={ClipboardList} value={route || line?.route || ""} onChange={setRoute} />
          <FormField id="when" label="Administration date and time" icon={Calendar} type="datetime-local" value={when} onChange={setWhen} />
        </div>
        {batches.data && batches.data.items.length === 0 && <p className="field-error" role="alert">No usable batch of this medicine is in stock (expired, recalled, quarantined and empty batches are excluded).</p>}
        {isPartial && <FormTextArea id="partial" label={`Reason for a partial dose (${qty(q)} of ${qty(line!.remaining_quantity)} ${line!.unit})`} rows={2} value={partial} onChange={setPartial} error={errors.partial} />}
        <FormTextArea id="obs" label="Observations (optional)" rows={2} value={obs} onChange={setObs} />
        <FormTextArea id="reaction" label="Patient reaction or side effects (optional)" rows={2} value={reaction} onChange={setReaction} />
        {reaction.trim() && <FormSelect id="severity" label="Reaction severity" value={severity} onChange={setSeverity} error={errors.severity} placeholder="Select severity" options={[{ value: "mild", label: "Mild" }, { value: "moderate", label: "Moderate" }, { value: "severe", label: "Severe" }, { value: "life_threatening", label: "Life-threatening" }]} />}
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy || open.length === 0}>{busy ? "Recording…" : "Confirm administration"}</button>
        </div>
      </form>
    </Modal>
  );
}

function CorrectModal({ treatment, administrationId, onClose, onDone }: { treatment: TreatmentDetail; administrationId: string; onClose: () => void; onDone: (d: TreatmentDetail) => void }) {
  const toast = useToast();
  const a = treatment.administrations.find((x) => x.id === administrationId)!;
  const [quantity, setQuantity] = useState(String(a.quantity));
  return (
    <ReasonModal title="Correct administration" submitLabel="Post correction" label="Reason for the correction (required)" onClose={onClose}
      intro={<>Recorded: <strong>{qty(a.quantity)} {a.unit}</strong> of {a.medicine}. The original record stays visible; a reversal is posted and the corrected quantity is recorded. Enter 0 to void it.</>}
      onSubmit={async (reason) => { const { data, message } = await request<{ detail: TreatmentDetail }>(`/treatments/administrations/${administrationId}/correct`, { method: "POST", body: { quantity: Number(quantity), reason } }); toast.success(message); onDone(data.detail); }}>
      <FormField id="cq" label={`Correct quantity (${a.unit})`} icon={ClipboardList} type="number" value={quantity} onChange={setQuantity} />
    </ReasonModal>
  );
}

function Detail({ id, base, role }: { id: string; base: string; role: Role }) {
  const toast = useToast();
  const [v, setV] = useState(0);
  const [act, setAct] = useState<Act | null>(null);
  const { data, error } = useApi<TreatmentDetail>(`/treatments/${id}`, v);
  if (error) return <div className="form-message" role="alert">{error} <Link to={base}>Back</Link></div>;
  if (!data) return <p className="field-hint" role="status">Loading treatment…</p>;
  const reload = () => { setAct(null); setV((n) => n + 1); };
  const simple = async (path: string, body?: unknown) => { const { message } = await request(`/treatments/${id}/${path}`, { method: "POST", body }); toast.success(message); reload(); };
  const run = (a: Act) => {
    if (a === "approve") { if (window.confirm("Approve this treatment? A Nurse will be able to administer it.")) void simple("approve").catch((e) => toast.error(errorMessage(e))); }
    else if (a === "start") void simple("start").catch((e) => toast.error(errorMessage(e)));
    else setAct(a);
  };
  return (
    <>
      <TreatmentDetailView data={data} role={role} back={base} onAct={run} />
      {act === "reject" && <ReasonModal title="Reject treatment" danger submitLabel="Reject" onClose={() => setAct(null)} onSubmit={async (reason) => simple("reject", { reason })} />}
      {act === "cancel" && <ReasonModal title="Cancel treatment" danger submitLabel="Cancel treatment" intro="Anything already administered stays on record." onClose={() => setAct(null)} onSubmit={async (reason) => simple("cancel", { reason })} />}
      {act === "complete" && <ReasonModal title="Complete treatment" submitLabel="Complete" label="Outcome / observations (required)" minLength={3} onClose={() => setAct(null)} onSubmit={async (reason) => simple("complete", { outcome: reason, observations: reason })} />}
      {act === "administer" && <AdministerModal treatment={data} onClose={() => setAct(null)} onDone={reload} />}
      {typeof act === "object" && act && "correct" in act && <CorrectModal treatment={data} administrationId={act.correct} onClose={() => setAct(null)} onDone={reload} />}
    </>
  );
}

export function TreatmentsPage({ base, role }: { base: string; role: Role }) {
  const { pathname } = useLocation();
  const seg = pathname.slice(base.length).split("/").filter(Boolean)[0];
  if (seg === "new" && role === "doctor") return <CreatePage base={base} />;
  return seg ? <Detail id={seg} base={base} role={role} /> : <ListPage base={base} role={role} />;
}

export const AdminTreatments = () => <TreatmentsPage base="/admin/treatments" role="admin" />;
export const DoctorTreatments = () => <TreatmentsPage base="/doctor/treatments" role="doctor" />;
export const NurseAdministration = () => <TreatmentsPage base="/nurse/administration" role="nurse" />;
export const MyTreatments = () => <TreatmentsPage base="/patient/treatments" role="patient" />;
