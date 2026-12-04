import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUpDown, Search } from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import ClinicDocumentTable from "../clinic/ClinicDocumentTable";
import ClinicProfileView from "../clinic/ClinicProfileView";
import DecisionModal from "../clinic/DecisionModal";
import DocumentPreview from "../clinic/DocumentPreview";
import { facilityLabel, formatDate, formatDay } from "../clinic/format";
import HistoryList from "../clinic/HistoryList";
import StatusBadge from "../clinic/StatusBadge";
import { actionsFor } from "../clinic/actions";
import type { ApplicationDetail, ApplicationList, ApplicationListItem, ClinicDocument, Decision } from "../clinic/types";

const TABS: { key: string; label: string; countKey: string }[] = [
  { key: "all", label: "All Clinics", countKey: "all" },
  { key: "pending_approval", label: "Pending Approval", countKey: "pending_approval" },
  { key: "approved", label: "Approved", countKey: "approved" },
  { key: "rejected", label: "Rejected", countKey: "rejected" },
  { key: "suspended", label: "Suspended", countKey: "suspended" },
];

const BASE = "/super-admin/organizations-clinics";
const PAGE_SIZE = 10;

type SortKey = "name" | "submitted_at" | "status" | "created_at";

// ---------------------------------------------------------------------------- list

interface TableProps {
  items: ApplicationListItem[];
  sort: SortKey;
  order: "asc" | "desc";
  onSort: (key: SortKey) => void;
  onView: (c: ApplicationListItem) => void;
  onAction: (c: ApplicationListItem, kind: Decision) => void;
}

/** The applications table. Presentational. */
export function ClinicApplicationTable({ items, sort, order, onSort, onView, onAction }: TableProps) {
  const head = (key: SortKey, label: string) => (
    <th aria-sort={sort === key ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(key)}>
        {label} <ArrowUpDown size={13} />
      </button>
    </th>
  );
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            {head("name", "Organization Name")}
            <th>Organization Type</th>
            <th>Admin Name</th>
            <th>Email</th>
            <th>Contact Number</th>
            {head("submitted_at", "Submission Date")}
            {head("status", "Status")}
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id}>
              <td><button type="button" className="link-button" onClick={() => onView(c)}>{c.organisation_name}</button></td>
              <td>{facilityLabel(c.facility_type)}</td>
              <td>{c.admin_name ?? "—"}</td>
              <td>{c.email ?? "—"}</td>
              <td>{c.phone ?? "—"}</td>
              <td>{formatDay(c.submitted_at)}</td>
              <td><StatusBadge status={c.approval_status} /></td>
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onView(c)}>View</button>
                {actionsFor(c.approval_status).map((a) => (
                  <button key={a.kind} type="button" className={`secondary-button small${a.kind === "reject" || a.kind === "suspend" ? " danger" : ""}`} onClick={() => onAction(c, a.kind)}>
                    {a.label}
                  </button>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClinicApplicationList() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState<{ clinic: ApplicationListItem; kind: Decision } | null>(null);
  const [result, setResult] = useState<{ key: string; data?: ApplicationList; error?: string } | null>(null);

  // debounce the search box
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const key = JSON.stringify({ tab, search, sort, order, page, reload });
  const loading = result?.key !== key;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const qs = new URLSearchParams({ status: tab, sort, order, page: String(page), limit: String(PAGE_SIZE) });
      if (search) qs.set("search", search);
      try {
        const { data } = await request<ApplicationList>(`/platform/clinics?${qs.toString()}`);
        if (!cancelled) setResult({ key, data });
      } catch (err) {
        if (!cancelled) setResult({ key, error: errorMessage(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, tab, search, sort, order, page]);

  const data = result?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const onSort = (k: SortKey) => {
    if (k === sort) setOrder((o) => (o === "asc" ? "desc" : "asc"));
    else {
      setSort(k);
      setOrder("asc");
    }
    setPage(1);
  };

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>Organization &amp; Clinic</h1>
          <p>Review registrations and manage approved clinics.</p>
        </div>
      </div>

      <section className="dashboard-panel">
        <div className="role-tabs" role="tablist" aria-label="Status">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`role-tab${tab === t.key ? " active" : ""}`}
              onClick={() => { setTab(t.key); setPage(1); }}
            >
              {t.label}
              {data && <span className="tab-count">{data.counts[t.countKey] ?? 0}</span>}
            </button>
          ))}
        </div>

        <div className="list-toolbar">
          <div className="dashboard-search list-search">
            <Search size={18} />
            <input
              placeholder="Search by organization or Admin name…"
              aria-label="Search by organization or Admin name"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
        </div>

        {result?.error && <div className="form-message" role="alert">{result.error}</div>}
        {loading && !data && <p className="field-hint" role="status">Loading…</p>}

        {data && (
          <>
            {data.items.length === 0 ? (
              <p className="queue-description">No clinics match these filters.</p>
            ) : (
              <ClinicApplicationTable
                items={data.items}
                sort={sort}
                order={order}
                onSort={onSort}
                onView={(c) => navigate(`${BASE}/${c.id}`)}
                onAction={(clinic, kind) => setPending({ clinic, kind })}
              />
            )}
            <div className="pagination">
              <span className="cell-sub">{data.total} {data.total === 1 ? "clinic" : "clinics"}{loading ? " · updating…" : ""}</span>
              <div>
                <button type="button" className="secondary-button small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span className="page-indicator">Page {page} of {pages}</span>
                <button type="button" className="secondary-button small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </section>

      {pending && (
        <DecisionModal
          kind={pending.kind}
          clinicId={pending.clinic.id}
          clinicName={pending.clinic.organisation_name}
          onClose={() => setPending(null)}
          onDone={() => { setPending(null); setReload((n) => n + 1); }}
        />
      )}
    </>
  );
}

// -------------------------------------------------------------------------- detail

interface ReviewProps {
  data: ApplicationDetail;
  onAction: (kind: Decision) => void;
}

/** The review page body: sections A–F plus history. Presentational. */
export function ClinicApplicationReview({ data, onAction }: ReviewProps) {
  const [preview, setPreview] = useState<ClinicDocument | null>(null);
  const path = (d: ClinicDocument) => `/platform/clinics/${data.id}/documents/${d.id}/download`;
  const actions = actionsFor(data.approval_status);

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to Organization &amp; Clinic</Link>
          <h1>{data.profile.name}</h1>
          <p>
            <StatusBadge status={data.approval_status} />{" "}
            {data.admin && <span className="cell-sub">Registered by {data.admin.name} · {data.admin.email}</span>}
          </p>
        </div>
      </div>

      {(data.approval_status === "rejected" || data.approval_status === "suspended") && data.status_reason && (
        <div className="alert-panel alert-danger" role="status">
          <div>
            <strong>{data.approval_status === "rejected" ? "Rejection reason" : "Suspension reason"}</strong>
            <p className="reason-text">{data.status_reason}</p>
            <p className="cell-sub">{formatDate(data.status_changed_at)}</p>
          </div>
        </div>
      )}

      <ClinicProfileView profile={data.profile} />

      <section className="dashboard-panel section-card">
        <div className="panel-heading">
          <div>
            <h3>E. Uploaded Documents</h3>
            <p>
              {data.missing.documents.length
                ? `Missing required: ${data.missing.documents.join(", ")}`
                : "All mandatory documents are present"}
            </p>
          </div>
        </div>
        <ClinicDocumentTable
          documents={data.documents}
          onView={setPreview}
          onDownload={(d) => void downloadFile(path(d)).then(({ blob, filename }) => saveBlob(blob, filename))}
        />
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>F. Review Actions</h3></div></div>
        {actions.length === 0 ? (
          <p className="queue-description">No review action is available while the application is {data.approval_status === "profile_incomplete" ? "still being completed by the Admin" : "in this state"}.</p>
        ) : (
          <div className="menu-actions">
            {actions.map((a) => (
              <button
                key={a.kind}
                type="button"
                className={a.kind === "approve" || a.kind === "reactivate" ? "primary-button decision-button" : "secondary-button danger"}
                onClick={() => onAction(a.kind)}
              >
                {a.label === "Approve" ? "Accept" : a.label}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Status history</h3><p>Every review and resubmission is recorded</p></div></div>
        <HistoryList items={data.history} />
      </section>

      {preview && <DocumentPreview path={path(preview)} title={preview.label} onClose={() => setPreview(null)} />}
    </>
  );
}

function ClinicApplicationDetail({ id }: { id: string }) {
  const [reload, setReload] = useState(0);
  const [action, setAction] = useState<Decision | null>(null);
  const [state, setState] = useState<{ key: string; data?: ApplicationDetail; error?: string } | null>(null);
  const key = `${id}:${reload}`;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<ApplicationDetail>(`/platform/clinics/${id}`);
        if (!cancelled) setState({ key, data });
      } catch (err) {
        if (!cancelled) setState({ key, error: errorMessage(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, key]);

  if (state?.error) return <div className="form-message" role="alert">{state.error} <Link to={BASE}>Back to the list</Link></div>;
  if (!state?.data) return <p className="field-hint" role="status">Loading application…</p>;
  const data = state.data;
  return (
    <>
      <ClinicApplicationReview data={data} onAction={setAction} />
      {action && (
        <DecisionModal
          kind={action}
          clinicId={data.id}
          clinicName={data.profile.name ?? "this clinic"}
          onClose={() => setAction(null)}
          onDone={() => { setAction(null); setReload((n) => n + 1); }}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------- entry point

export default function OrganizationClinic() {
  const { pathname } = useLocation();
  const id = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  return id ? <ClinicApplicationDetail id={id} /> : <ClinicApplicationList />;
}
