import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import DocumentPreview from "../clinic/DocumentPreview";
import { formatDate, formatDay } from "../clinic/format";
import ProfDecisionModal from "../prof/ProfDecisionModal";
import { ACTION_LABEL, availableActions, type ProfDecision } from "../prof/actions";
import { accountLabel, docLabel } from "../prof/format";
import { KV, KVSection } from "../prof/KV";
import ProfDocs, { type DocRowData } from "../prof/ProfDocs";
import ProfHistory from "../prof/ProfHistory";
import ProfStatusBadge from "../prof/ProfStatusBadge";
import type { Profession, VerificationDetail, VerificationHistoryItem, VerificationItem, VerificationList } from "../prof/types";

const BASE = "/super-admin/professional-verification";
const PAGE_SIZE = 10;
const TABS = [
  { key: "all", label: "All" },
  { key: "pending_verification", label: "Pending Verification" },
  { key: "verified", label: "Verified" },
  { key: "rejected", label: "Rejected" },
  { key: "suspended", label: "Suspended" },
];

interface TableProps {
  profession: Profession;
  items: VerificationItem[];
  onView: (i: VerificationItem) => void;
  onAction: (i: VerificationItem, k: ProfDecision) => void;
}

/** The verification list. Presentational. */
export function VerificationTable({ profession, items, onView, onAction }: TableProps) {
  const label = profession === "doctor" ? "Doctor" : "Nurse";
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>{label} Name</th>
            <th>Clinic Name</th>
            <th>Email</th>
            <th>{profession === "doctor" ? "Specialization" : "Qualification"}</th>
            <th>Registration Number</th>
            <th>Submission Date</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td><button type="button" className="link-button" onClick={() => onView(i)}>{i.name}</button></td>
              <td>{i.clinic_name ?? "—"}</td>
              <td>{i.email}</td>
              <td>{(profession === "doctor" ? i.specialization : i.qualification) ?? "—"}</td>
              <td>{i.registration_number ?? "—"}</td>
              <td>{formatDay(i.submitted_at)}</td>
              <td><ProfStatusBadge status={i.status} /></td>
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onView(i)}>View</button>
                {availableActions(i.actions).map((k) => (
                  <button key={k} type="button" className={`secondary-button small${k === "reject" || k === "suspend" ? " danger" : ""}`} onClick={() => onAction(i, k)}>{ACTION_LABEL[k]}</button>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VerificationListPage({ profession }: { profession: Profession }) {
  const label = profession === "doctor" ? "Doctor" : "Nurse";
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState<{ item: VerificationItem; kind: ProfDecision } | null>(null);
  const [result, setResult] = useState<{ key: string; data?: VerificationList; error?: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const key = JSON.stringify({ profession, tab, search, order, page, reload });
  const loading = result?.key !== key;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const qs = new URLSearchParams({ profession, status: tab, order, page: String(page), limit: String(PAGE_SIZE) });
      if (search) qs.set("search", search);
      try {
        const { data } = await request<VerificationList>(`/platform/professionals?${qs.toString()}`);
        if (!cancelled) setResult({ key, data });
      } catch (err) {
        if (!cancelled) setResult({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [key, profession, tab, search, order, page]);

  const data = result?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const base = `${BASE}/${profession}s`;

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>{label} Verification</h1>
          <p>Review submitted professional profiles. Only the Super Admin can verify, reject, suspend or reactivate.</p>
        </div>
      </div>
      <section className="dashboard-panel">
        <div className="role-tabs" role="tablist" aria-label="Status">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`role-tab${tab === t.key ? " active" : ""}`} onClick={() => { setTab(t.key); setPage(1); }}>
              {t.label}
              {data && <span className="tab-count">{data.counts[t.key] ?? 0}</span>}
            </button>
          ))}
        </div>
        <div className="list-toolbar">
          <div className="dashboard-search list-search">
            <Search size={18} />
            <input placeholder="Search by name, email or registration number…" aria-label="Search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
          </div>
          <select className="form-select" aria-label="Sort by submission date" value={order} onChange={(e) => { setOrder(e.target.value as "asc" | "desc"); setPage(1); }}>
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>
        {result?.error && <div className="form-message" role="alert">{result.error}</div>}
        {loading && !data && <p className="field-hint" role="status">Loading…</p>}
        {data && (
          <>
            {data.items.length === 0 ? <p className="queue-description">No {label.toLowerCase()} applications match these filters.</p> : (
              <VerificationTable profession={profession} items={data.items} onView={(i) => navigate(`${base}/${i.id}`)} onAction={(item, kind) => setPending({ item, kind })} />
            )}
            <div className="pagination">
              <span className="cell-sub">{data.total} application{data.total === 1 ? "" : "s"}{loading ? " · updating…" : ""}</span>
              <div>
                <button type="button" className="secondary-button small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span className="page-indicator">Page {page} of {pages}</span>
                <button type="button" className="secondary-button small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </section>
      {pending && <ProfDecisionModal kind={pending.kind} profileId={pending.item.id} name={pending.item.name} onClose={() => setPending(null)} onDone={() => { setPending(null); setReload((n) => n + 1); }} />}
    </>
  );
}

interface ReviewProps {
  data: VerificationDetail;
  history: VerificationHistoryItem[];
  onAction: (k: ProfDecision) => void;
}

/** The application review page. Presentational. */
export function VerificationReview({ data, history, onAction }: ReviewProps) {
  const [preview, setPreview] = useState<{ path: string; title: string } | null>(null);
  const p = data.professional;
  const isDoctor = data.profession === "doctor";
  const list = `${BASE}/${data.profession}s`;
  const actions = availableActions(data.actions);
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={list} className="back-link"><ArrowLeft size={15} /> Back to {isDoctor ? "Doctor" : "Nurse"} Verification</Link>
          <h1>{data.personal.name}</h1>
          <p><ProfStatusBadge status={data.status} /> <span className="cell-sub">Submitted {formatDate(data.submitted_at)}</span></p>
        </div>
      </div>

      {data.status === "rejected" && data.rejection_reason && <div className="alert-panel alert-danger" role="status"><div><strong>Rejection reason</strong><p className="reason-text">{data.rejection_reason}</p></div></div>}
      {data.status === "suspended" && data.suspension_reason && <div className="alert-panel alert-danger" role="status"><div><strong>Suspension reason</strong><p className="reason-text">{data.suspension_reason}</p><p className="cell-sub">{formatDate(data.suspended_at)}</p></div></div>}

      <KVSection title="Personal Information">
          <KV label="Name" value={data.personal.name} />
          <KV label="Email" value={data.personal.email} />
          <KV label="Mobile number" value={data.personal.phone} />
          <KV label="Date of birth" value={data.personal.date_of_birth ? formatDay(data.personal.date_of_birth) : null} />
          <KV label="Account status" value={accountLabel(data.account_status)} />
          <KV label="Account created" value={formatDate(data.personal.registered_at)} />
      </KVSection>

      <KVSection title="Professional Information">
          <KV label={isDoctor ? "Medical degree" : "Nursing qualification"} value={p.qualification} />
          {isDoctor && <KV label="Specialization" value={p.specialization} />}
          <KV label="Registration number" value={p.registration_number} />
          <KV label="Registration council / authority" value={p.registration_body} />
          <KV label="Registration country" value={p.registration_country} />
          <KV label="Year of registration" value={p.registration_year} />
          <KV label="Years of experience" value={p.years_of_experience} />
          <KV label="Designation" value={p.designation} />
          <KV label="Previous employment" value={p.previous_employment} />
        {p.bio && <KV label="Professional bio" value={<span className="reason-text">{p.bio}</span>} wide />}
      </KVSection>

      {data.clinics.map((c) => (
        <KVSection title="Associated Clinic" key={c.id}>
          <KV label="Clinic" value={c.name} />
          <KV label="Clinic approval" value={c.approval_status.replace("_", " ")} />
          <KV label="Email" value={c.email} />
          <KV label="Phone" value={c.phone} />
          <KV label="Location" value={c.location} />
        </KVSection>
      ))}

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Uploaded Documents</h3></div></div>
        <ProfDocs
          documents={data.documents as DocRowData[]}
          onView={(d) => setPreview({ path: data.documents.find((x) => x.id === d.id)!.download_url!, title: docLabel(d.credential_type) })}
          onDownload={(d) => void downloadFile(data.documents.find((x) => x.id === d.id)!.download_url!).then(({ blob, filename }) => saveBlob(blob, filename))}
        />
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Review Actions</h3></div></div>
        {actions.length === 0 ? <p className="queue-description">No review action is available in this state.</p> : (
          <div className="menu-actions">
            {actions.map((k) => (
              <button key={k} type="button" className={k === "approve" || k === "reactivate" ? "primary-button decision-button" : "secondary-button danger"} onClick={() => onAction(k)}>{ACTION_LABEL[k]}</button>
            ))}
          </div>
        )}
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Verification history</h3><p>Every submission, decision and suspension is recorded</p></div></div>
        <ProfHistory items={history} />
      </section>
      {preview && <DocumentPreview path={preview.path} title={preview.title} onClose={() => setPreview(null)} />}
    </>
  );
}

function VerificationDetailPage({ id, profession }: { id: string; profession: Profession }) {
  const [reload, setReload] = useState(0);
  const [action, setAction] = useState<ProfDecision | null>(null);
  const [state, setState] = useState<{ key: string; data?: VerificationDetail; history?: VerificationHistoryItem[]; error?: string } | null>(null);
  const key = `${id}:${reload}`;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [d, h] = await Promise.all([
          request<VerificationDetail>(`/platform/professionals/${id}`),
          request<{ items: VerificationHistoryItem[] }>(`/platform/professionals/${id}/history`),
        ]);
        if (!cancelled) setState({ key, data: d.data, history: h.data.items });
      } catch (err) {
        if (!cancelled) setState({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [id, key]);

  if (state?.error) return <div className="form-message" role="alert">{state.error} <Link to={`${BASE}/${profession}s`}>Back to the list</Link></div>;
  if (!state?.data) return <p className="field-hint" role="status">Loading application…</p>;
  const data = state.data;
  return (
    <>
      <VerificationReview data={data} history={state.history ?? []} onAction={setAction} />
      {action && <ProfDecisionModal kind={action} profileId={data.id} name={data.personal.name} onClose={() => setAction(null)} onDone={() => { setAction(null); setReload((n) => n + 1); }} />}
    </>
  );
}

function VerificationPage({ profession }: { profession: Profession }) {
  const { pathname } = useLocation();
  const id = pathname.slice(`${BASE}/${profession}s`.length).split("/").filter(Boolean)[0];
  return id ? <VerificationDetailPage id={id} profession={profession} /> : <VerificationListPage profession={profession} />;
}

export const DoctorVerification = () => <VerificationPage profession="doctor" />;
export const NurseVerification = () => <VerificationPage profession="nurse" />;
