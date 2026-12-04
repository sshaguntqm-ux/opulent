import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUpDown, Search } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDay } from "../clinic/format";
import FormField from "../components/FormField";
import Modal from "../components/Modal";
import FormTextArea from "../components/FormTextArea";
import { useToast } from "../components/toast-context";
import { useFormValidation } from "../auth/useFormValidation";
import { optionalRule, phoneRule, textRule, maxLengthRule } from "../auth/validation";
import { CONSENT_LABEL, PROFILE_LABEL, SCREENING_LABEL, genderLabel } from "../patients/format";
import PatientRecordView from "../patients/PatientRecordView";
import StatusPill from "../patients/StatusPill";
import type { DoctorOption, PatientList, PatientListItem, PatientRecord } from "../patients/types";
import { Phone, UserRound } from "lucide-react";

const BASE = "/admin/patients";
const PAGE_SIZE = 10;
type SortKey = "name" | "created_at" | "date_of_birth";

interface TableProps {
  items: PatientListItem[];
  sort: SortKey;
  order: "asc" | "desc";
  onSort: (k: SortKey) => void;
  onView: (p: PatientListItem) => void;
  onAssign: (p: PatientListItem) => void;
}

/** The patient list. Presentational. */
export function PatientTable({ items, sort, order, onSort, onView, onAssign }: TableProps) {
  const head = (k: SortKey, label: string) => (
    <th aria-sort={sort === k ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(k)}>{label} <ArrowUpDown size={13} /></button>
    </th>
  );
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            {head("name", "Patient Name")}
            <th>Email</th>
            <th>Contact Number</th>
            {head("date_of_birth", "DOB / Age")}
            <th>Gender</th>
            <th>Profile</th>
            <th>Screening</th>
            <th>Consent</th>
            <th>Assigned Doctor</th>
            <th>Account</th>
            {head("created_at", "Registered")}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td><button type="button" className="link-button" onClick={() => onView(p)}>{p.name}</button><small className="cell-sub">{p.medical_record_number}</small></td>
              <td>{p.email ?? "—"}</td>
              <td>{p.phone ?? "—"}</td>
              <td>{p.date_of_birth ? formatDay(p.date_of_birth) : "—"}{p.age !== null && <small className="cell-sub">{p.age} years</small>}</td>
              <td>{genderLabel(p.gender)}</td>
              <td><StatusPill value={p.profile_status} labels={PROFILE_LABEL} /></td>
              <td><StatusPill value={p.screening_status} labels={SCREENING_LABEL} /></td>
              <td><StatusPill value={p.consent_status} labels={CONSENT_LABEL} /></td>
              <td>{p.assigned_doctor?.name ?? <span className="cell-sub inline">Not assigned</span>}</td>
              <td>{p.account_status ? <StatusPill value={p.account_status} labels={{ active: "Active", invited: "Invited", locked: "Inactive", suspended: "Suspended", closed: "Inactive" }} /> : "—"}</td>
              <td>{formatDay(p.created_at)}</td>
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onView(p)}>View</button>
                <button type="button" className="secondary-button small" onClick={() => onAssign(p)}>{p.assigned_doctor ? "Reassign" : "Assign Doctor"}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AssignModal({ patient, onClose, onDone }: { patient: { id: string; name: string; assignedId?: string | null }; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [doctors, setDoctors] = useState<DoctorOption[] | null>(null);
  const [error, setError] = useState("");
  const [pick, setPick] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<{ items: DoctorOption[] }>("/clinic-patients/eligible-doctors");
        if (!cancelled) setDoctors(data.items);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const submit = async () => {
    if (!pick) { setError("Please choose a doctor."); return; }
    setBusy(true);
    setError("");
    try {
      await request(`/clinic-patients/${patient.id}/assign-doctor`, { method: "POST", body: { doctor_user_id: pick, ...(reason.trim() ? { reason: reason.trim() } : {}) } });
      toast.success("Doctor assigned.");
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal title={`Assign Doctor — ${patient.name}`} onClose={onClose}>
      {!doctors && !error && <p className="field-hint" role="status">Loading doctors…</p>}
      {doctors && doctors.length === 0 && <p className="queue-description">No eligible doctors. A doctor must be verified, active, and belong to this clinic.</p>}
      {doctors && doctors.length > 0 && (
        <div className="choice-list" role="radiogroup" aria-label="Doctors">
          {doctors.map((d) => (
            <label key={d.id} className={`choice${pick === d.id ? " selected" : ""}${d.id === patient.assignedId ? " disabled" : ""}`}>
              <input type="radio" name="doctor" value={d.id} checked={pick === d.id} disabled={d.id === patient.assignedId} onChange={() => setPick(d.id)} />
              <span><strong>{d.name}</strong><small className="cell-sub">{[d.specialization, d.qualification].filter(Boolean).join(" · ") || d.email} · {d.active_patients} active patient{d.active_patients === 1 ? "" : "s"}{d.id === patient.assignedId ? " · currently assigned" : ""}</small></span>
            </label>
          ))}
        </div>
      )}
      <FormTextArea id="reason" label="Reason (optional, kept in the assignment history)" value={reason} onChange={setReason} rows={3} />
      {error && <div className="form-message" role="alert">{error}</div>}
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="primary-button" onClick={() => void submit()} disabled={busy || !doctors?.length}>{busy ? "Saving…" : "Assign"}</button>
      </div>
    </Modal>
  );
}

function PatientListPage() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState("");
  const [account, setAccount] = useState("");
  const [assigned, setAssigned] = useState("");
  const [sort, setSort] = useState<SortKey>("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [assign, setAssign] = useState<PatientListItem | null>(null);
  const [result, setResult] = useState<{ key: string; data?: PatientList; error?: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const key = JSON.stringify({ search, profile, account, assigned, sort, order, page, reload });
  const loading = result?.key !== key;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const qs = new URLSearchParams({ sort, order, page: String(page), limit: String(PAGE_SIZE) });
      if (search) qs.set("search", search);
      if (profile) qs.set("profile", profile);
      if (account) qs.set("account_status", account);
      if (assigned) qs.set("assigned", assigned);
      try {
        const { data } = await request<PatientList>(`/clinic-patients?${qs.toString()}`);
        if (!cancelled) setResult({ key, data });
      } catch (err) {
        if (!cancelled) setResult({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [key, search, profile, account, assigned, sort, order, page]);

  const data = result?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const onSort = (k: SortKey) => {
    if (k === sort) setOrder((o) => (o === "asc" ? "desc" : "asc"));
    else { setSort(k); setOrder(k === "name" ? "asc" : "desc"); }
    setPage(1);
  };

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>Patient List</h1>
          <p>Patients of your clinic, their intake, screening and consent status.</p>
        </div>
        <div className="page-actions"><Link to={`${BASE}/add`} className="primary-button button-link">Add Patient</Link></div>
      </div>
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <div className="dashboard-search list-search">
            <Search size={18} />
            <input placeholder="Search by name, email or record number…" aria-label="Search patients" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
          </div>
          <select className="form-select" aria-label="Profile status" value={profile} onChange={(e) => { setProfile(e.target.value); setPage(1); }}>
            <option value="">All profiles</option><option value="completed">Profile completed</option><option value="incomplete">Profile incomplete</option>
          </select>
          <select className="form-select" aria-label="Account status" value={account} onChange={(e) => { setAccount(e.target.value); setPage(1); }}>
            <option value="">All accounts</option><option value="active">Active</option><option value="invited">Invited</option><option value="inactive">Inactive</option>
          </select>
          <select className="form-select" aria-label="Doctor assignment" value={assigned} onChange={(e) => { setAssigned(e.target.value); setPage(1); }}>
            <option value="">Any doctor</option><option value="none">Not assigned</option>
          </select>
        </div>
        {result?.error && <div className="form-message" role="alert">{result.error}</div>}
        {loading && !data && <p className="field-hint" role="status">Loading…</p>}
        {data && (
          <>
            {data.items.length === 0 ? <p className="queue-description">No patients match these filters.</p> : (
              <PatientTable items={data.items} sort={sort} order={order} onSort={onSort} onView={(p) => navigate(`${BASE}/${p.id}`)} onAssign={setAssign} />
            )}
            <div className="pagination">
              <span className="cell-sub">{data.total} patient{data.total === 1 ? "" : "s"}{loading ? " · updating…" : ""}</span>
              <div>
                <button type="button" className="secondary-button small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span className="page-indicator">Page {page} of {pages}</span>
                <button type="button" className="secondary-button small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </section>
      {assign && <AssignModal patient={{ id: assign.id, name: assign.name, assignedId: assign.assigned_doctor?.id }} onClose={() => setAssign(null)} onDone={() => { setAssign(null); setReload((n) => n + 1); }} />}
    </>
  );
}

// ---------------------------------------------------------------- detail

function EditCard({ record, onCancel, onSaved }: { record: PatientRecord; onCancel: () => void; onSaved: () => void }) {
  const toast = useToast();
  const p = record.patient;
  const { values, errors, setField, blurField, validateAll } = useFormValidation(
    { given_name: p.given_name, family_name: p.family_name, phone: p.phone ?? "", address_line1: p.address_line1 ?? "", city: p.city ?? "", emergency_contact_name: p.emergency_contact_name ?? "", emergency_contact_phone: p.emergency_contact_phone ?? "", emergency_contact_relationship: p.emergency_contact_relationship ?? "" },
    { given_name: textRule(100), family_name: textRule(100), phone: optionalRule(phoneRule), address_line1: optionalRule(maxLengthRule(200)), city: optionalRule(maxLengthRule(100)), emergency_contact_name: optionalRule(maxLengthRule(200)), emergency_contact_phone: optionalRule(phoneRule), emergency_contact_relationship: optionalRule(maxLengthRule(80)) },
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  type K = keyof typeof values;
  const f = (k: K) => ({ value: values[k], onChange: (v: string) => setField(k, v), onBlur: () => blurField(k), error: errors[k] });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !validateAll()) return;
    setBusy(true);
    try {
      const body: Record<string, string> = {};
      for (const k of Object.keys(values) as K[]) if (values[k].trim()) body[k] = values[k].trim();
      await request(`/clinic-patients/${p.id}`, { method: "PATCH", body });
      toast.success("Details saved.");
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Edit administrative details</h3><p>Medical information can only be changed by the patient or recorded by a Doctor.</p></div></div>
        <div className="form-grid">
          <FormField id="given_name" label="First name" icon={UserRound} {...f("given_name")} />
          <FormField id="family_name" label="Last name" icon={UserRound} {...f("family_name")} />
          <FormField id="phone" label="Contact number" icon={Phone} type="tel" {...f("phone")} />
          <FormField id="address_line1" label="Street address" icon={UserRound} {...f("address_line1")} />
          <FormField id="city" label="City" icon={UserRound} {...f("city")} />
          <FormField id="emergency_contact_name" label="Emergency contact name" icon={UserRound} {...f("emergency_contact_name")} />
          <FormField id="emergency_contact_phone" label="Emergency contact number" icon={Phone} type="tel" {...f("emergency_contact_phone")} />
          <FormField id="emergency_contact_relationship" label="Relationship" icon={UserRound} {...f("emergency_contact_relationship")} />
        </div>
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="menu-actions">
          <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </section>
    </form>
  );
}

function PatientDetailPage({ id }: { id: string }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ key: number; data?: PatientRecord; error?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [assign, setAssign] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<PatientRecord>(`/clinic-patients/${id}`);
        if (!cancelled) setState({ key: version, data });
      } catch (err) {
        if (!cancelled) setState({ key: version, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [id, version]);
  const reload = () => setVersion((n) => n + 1);

  const account = async (kind: "activate" | "deactivate" | "resend") => {
    if (kind === "deactivate" && !window.confirm("Deactivate this account? The patient will be signed out immediately.")) return;
    setBusy(true);
    try {
      await request(kind === "resend" ? `/auth/invitations/${state?.data?.account.user_id}/resend` : `/clinic-patients/${id}/${kind}`, { method: "POST" });
      toast.success(kind === "resend" ? "Invitation resent." : kind === "activate" ? "Account activated." : "Account deactivated.");
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (state?.error) return <div className="form-message" role="alert">{state.error} <Link to={BASE}>Back to the list</Link></div>;
  if (!state?.data) return <p className="field-hint" role="status">Loading patient…</p>;
  const r = state.data;
  const name = `${r.patient.given_name} ${r.patient.family_name}`;
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to Patient List</Link>
          <h1>{name}</h1>
          <p><StatusPill value={r.statuses.profile} labels={PROFILE_LABEL} /> <span className="cell-sub inline">{r.patient.medical_record_number}</span></p>
        </div>
        <div className="page-actions">
          <button type="button" className="secondary-button" onClick={() => setAssign(true)}>{r.assigned_doctor ? "Reassign Doctor" : "Assign Doctor"}</button>
          <button type="button" className="secondary-button" onClick={() => setEditing((v) => !v)}>{editing ? "Close editor" : "Edit details"}</button>
          {r.can_deactivate && <button type="button" className="secondary-button danger" disabled={busy} onClick={() => void account("deactivate")}>Deactivate</button>}
          {r.can_activate && <button type="button" className="secondary-button" disabled={busy} onClick={() => void account("activate")}>Activate</button>}
          {r.can_resend_invitation && <button type="button" className="secondary-button" disabled={busy} onClick={() => void account("resend")}>Resend invitation</button>}
        </div>
      </div>
      {editing && <EditCard record={r} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />}
      <PatientRecordView record={r} docPathBase={`/patients/${r.patient.id}/documents`} />
      {assign && <AssignModal patient={{ id: r.patient.id, name, assignedId: r.assigned_doctor?.id }} onClose={() => setAssign(false)} onDone={() => { setAssign(false); reload(); }} />}
    </>
  );
}

export default function PatientListEntry() {
  const { pathname } = useLocation();
  const id = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  return id ? <PatientDetailPage id={id} /> : <PatientListPage />;
}

