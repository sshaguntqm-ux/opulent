import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDay } from "../clinic/format";
import { CONSENT_LABEL, QUEUE_LABEL, SCREENING_LABEL, TREATMENT_LABEL } from "../patients/format";
import PatientRecordView from "../patients/PatientRecordView";
import StatusPill from "../patients/StatusPill";
import type { DoctorPatientItem, PatientRecord } from "../patients/types";

const BASE = "/doctor/patients";
const PAGE_SIZE = 10;

export function DoctorPatientTable({ items, onView }: { items: DoctorPatientItem[]; onView: (p: DoctorPatientItem) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr><th>Patient</th><th>Contact</th><th>Medical History</th><th>Screening</th><th>Consent</th><th>Treatment</th><th>Queue</th><th>Assigned</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td><button type="button" className="link-button" onClick={() => onView(p)}>{p.name}</button>{p.age !== null && <small className="cell-sub">{p.age} years</small>}</td>
              <td>{p.email ?? "—"}<small className="cell-sub">{p.phone ?? ""}</small></td>
              <td>{p.medical_history.length ? p.medical_history.join(", ") : (p.profile_completed ? "None reported" : "Intake not submitted")}</td>
              <td><StatusPill value={p.screening_status} labels={SCREENING_LABEL} /></td>
              <td><StatusPill value={p.consent_status} labels={CONSENT_LABEL} /></td>
              <td><StatusPill value={p.treatment_status} labels={TREATMENT_LABEL} /></td>
              <td>{p.queue_status ? <StatusPill value={p.queue_status} labels={QUEUE_LABEL} /> : "—"}</td>
              <td>{formatDay(p.assigned_at)}</td>
              <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => onView(p)}>Open</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data?: { total: number; limit: number; items: DoctorPatientItem[] }; error?: string } | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);
  const key = JSON.stringify({ search, page });
  const loading = result?.key !== key;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (search) qs.set("search", search);
      try {
        const { data } = await request<{ total: number; limit: number; items: DoctorPatientItem[] }>(`/doctor/patients?${qs.toString()}`);
        if (!cancelled) setResult({ key, data });
      } catch (err) {
        if (!cancelled) setResult({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [key, search, page]);
  const data = result?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  return (
    <>
      <div className="dashboard-welcome"><div><h1>My Patients</h1><p>Patients assigned to you. You only see patients you are authorized to manage.</p></div></div>
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <div className="dashboard-search list-search"><Search size={18} /><input placeholder="Search by name or email…" aria-label="Search patients" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></div>
        </div>
        {result?.error && <div className="form-message" role="alert">{result.error}</div>}
        {loading && !data && <p className="field-hint" role="status">Loading…</p>}
        {data && (
          <>
            {data.items.length === 0 ? <p className="queue-description">No patients are assigned to you yet.</p> : <DoctorPatientTable items={data.items} onView={(p) => navigate(`${BASE}/${p.id}`)} />}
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
    </>
  );
}

function Detail({ id }: { id: string }) {
  const [state, setState] = useState<{ data?: PatientRecord; error?: string }>({});
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<PatientRecord>(`/doctor/patients/${id}`);
        if (!cancelled) setState({ data });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [id]);
  if (state.error) return <div className="form-message" role="alert">{state.error} <Link to={BASE}>Back to My Patients</Link></div>;
  if (!state.data) return <p className="field-hint" role="status">Loading patient…</p>;
  const r = state.data;
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to My Patients</Link>
          <h1>{r.patient.given_name} {r.patient.family_name}</h1>
          <p><span className="cell-sub inline">{r.patient.medical_record_number}</span></p>
        </div>
      </div>
      <PatientRecordView record={r} docPathBase={`/doctor/patients/${r.patient.id}/documents`} />
    </>
  );
}

export default function DoctorPatients() {
  const { pathname } = useLocation();
  const id = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  return id ? <Detail id={id} /> : <List />;
}
