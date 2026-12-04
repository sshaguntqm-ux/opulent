import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDate, formatDay } from "../clinic/format";
import FormField from "../components/FormField";
import FormTextArea from "../components/FormTextArea";
import Pager from "../components/Pager";
import ReasonModal from "../components/ReasonModal";
import { useToast } from "../components/toast-context";
import BatchBadge from "../drugbook/BatchBadge";
import { BATCH_LABEL, qty, typeLabel } from "../drugbook/format";
import type { Batch, BatchDetail, Paged, RecallReport } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";
import { KV, KVSection } from "../prof/KV";
import { Calendar } from "lucide-react";

const BASE = "/admin/drugbook/batches";

export function BatchTable({ items, onOpen, onAction }: { items: Batch[]; onOpen: (b: Batch) => void; onAction: (b: Batch, a: "quarantine" | "release" | "recall") => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Medicine</th><th>Batch Number</th><th>Manufacturer</th><th>Received</th><th>Expiry</th><th>Received Qty</th><th>Available Qty</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {items.map((b) => (
            <tr key={b.id}>
              <td><button type="button" className="link-button" onClick={() => onOpen(b)}>{b.medicine}</button>{b.strength && <small className="cell-sub">{b.strength}</small>}</td>
              <td className="mono">{b.batch_number}</td>
              <td>{b.manufacturer ?? "—"}</td>
              <td>{formatDay(b.received_at)}</td>
              <td>{formatDay(b.expires_on)}</td>
              <td>{qty(b.initial_quantity)} {b.unit}</td>
              <td>{qty(b.available_quantity)} {b.unit}{b.available_quantity !== b.current_quantity && <small className="cell-sub">{qty(b.current_quantity)} on hand, not usable</small>}</td>
              <td><BatchBadge status={b.status} /></td>
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onOpen(b)}>View</button>
                {b.status !== "recalled" && b.status !== "quarantined" && <button type="button" className="secondary-button small" onClick={() => onAction(b, "quarantine")}>Quarantine</button>}
                {b.status === "quarantined" && <button type="button" className="secondary-button small" onClick={() => onAction(b, "release")}>Release</button>}
                {b.status !== "recalled" && <button type="button" className="secondary-button small danger" onClick={() => onAction(b, "recall")}>Recall</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecallModal({ batch, onClose, onDone }: { batch: Batch; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notice, setNotice] = useState("");
  return (
    <ReasonModal title={`Recall batch ${batch.batch_number}`} danger submitLabel="Recall batch" label="Recall reason (required)"
      intro={<>This permanently stops <strong>{batch.medicine}</strong> batch <strong>{batch.batch_number}</strong> from being used. Clinic staff are notified by email (without patient details). A recall cannot be undone.</>}
      onClose={onClose}
      onSubmit={async (reason) => { await request(`/drugbook/batches/${batch.id}/recall`, { method: "POST", body: { reason, recall_date: date, ...(notice.trim() ? { supplier_notice: notice.trim() } : {}) } }); toast.success("Batch recalled."); onDone(); }}>
      <FormField id="recall_date" label="Recall date" icon={Calendar} type="date" value={date} onChange={setDate} />
      <FormTextArea id="supplier_notice" label="Manufacturer / supplier notification details (optional)" rows={2} value={notice} onChange={setNotice} />
    </ReasonModal>
  );
}

function ActionModals({ target, onClose, onDone }: { target: { batch: Batch; action: "quarantine" | "release" | "recall" } | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  if (!target) return null;
  const { batch, action } = target;
  if (action === "recall") return <RecallModal batch={batch} onClose={onClose} onDone={onDone} />;
  return (
    <ReasonModal title={action === "quarantine" ? `Quarantine batch ${batch.batch_number}` : `Release batch ${batch.batch_number}`} submitLabel={action === "quarantine" ? "Quarantine" : "Release"} onClose={onClose}
      intro={action === "quarantine" ? "A quarantined batch cannot be administered until it is released." : "The batch becomes available for administration again."}
      onSubmit={async (reason) => { await request(`/drugbook/batches/${batch.id}/${action}`, { method: "POST", body: { reason } }); toast.success(action === "quarantine" ? "Batch quarantined." : "Batch released."); onDone(); }} />
  );
}

function List() {
  const navigate = useNavigate();
  const { search: urlSearch } = useLocation();
  const initial = new URLSearchParams(urlSearch);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initial.get("status") ?? "");
  const medicineId = initial.get("medicine_id") ?? "";
  const [page, setPage] = useState(1);
  const [v, setV] = useState(0);
  const [target, setTarget] = useState<{ batch: Batch; action: "quarantine" | "release" | "recall" } | null>(null);
  useEffect(() => { const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [searchInput]);
  const { data, error, loading } = useApi<Paged<Batch>>(`/drugbook/batches${qs({ search, status, medicine_id: medicineId, page, limit: 10 })}`, v);
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Batch Management</h1><p>Every received batch is tracked separately. Status is worked out from stock, expiry and recall information.</p></div></div>
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <div className="dashboard-search list-search"><Search size={18} /><input placeholder="Search by medicine or batch number…" aria-label="Search batches" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></div>
          <select className="form-select" aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{Object.entries(BATCH_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {medicineId && <Link to={BASE} className="secondary-button small button-link">Clear medicine filter</Link>}
        </div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No batches match these filters.</p> : (
          <>
            <BatchTable items={data.items} onOpen={(b) => navigate(`${BASE}/${b.id}`)} onAction={(batch, action) => setTarget({ batch, action })} />
            <Pager page={page} total={data.total} limit={data.limit} noun="batch" loading={loading} onPage={setPage} />
          </>
        ))}
      </section>
      <ActionModals target={target} onClose={() => setTarget(null)} onDone={() => { setTarget(null); setV((n) => n + 1); }} />
    </>
  );
}

/** Everything about one batch: details, transactions and (when recalled) the recall + affected patients. */
export function BatchDetailView({ data, report, onAction, onFollowUp }: { data: BatchDetail; report: RecallReport | null; onAction: (a: "quarantine" | "release" | "recall") => void; onFollowUp: (text: string) => Promise<void> }) {
  const [follow, setFollow] = useState("");
  const [busy, setBusy] = useState(false);
  const b = data;
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to Batch Management</Link>
          <h1>{b.medicine} · {b.batch_number}</h1>
          <p><BatchBadge status={b.status} /> {b.unusable_reason && <span className="cell-sub inline">Cannot be administered: {b.unusable_reason}</span>}</p>
        </div>
        <div className="page-actions">
          {b.status !== "recalled" && b.status !== "quarantined" && <button type="button" className="secondary-button" onClick={() => onAction("quarantine")}>Quarantine</button>}
          {b.status === "quarantined" && <button type="button" className="secondary-button" onClick={() => onAction("release")}>Release</button>}
          {b.status !== "recalled" && <button type="button" className="secondary-button danger" onClick={() => onAction("recall")}>Recall batch</button>}
        </div>
      </div>
      {b.quarantine_reason && b.status === "quarantined" && <div className="alert-panel" role="status"><div><strong>Quarantined</strong><p className="reason-text">{b.quarantine_reason}</p></div></div>}
      {b.recall && (
        <div className="alert-panel alert-danger" role="status">
          <div>
            <strong>Recalled {formatDay(b.recall.recall_date)}{b.recall.recalled_by ? ` by ${b.recall.recalled_by}` : ""}</strong>
            <p className="reason-text">{b.recall.reason}</p>
            {b.recall.supplier_notice && <p className="cell-sub">Supplier / manufacturer notice: {b.recall.supplier_notice}</p>}
          </div>
        </div>
      )}
      <KVSection title="Batch Details">
        <KV label="Medicine" value={`${b.medicine}${b.strength ? ` ${b.strength}` : ""}`} /><KV label="Batch number" value={b.batch_number} /><KV label="Manufacturer" value={b.manufacturer} /><KV label="Supplier" value={b.supplier} />
        <KV label="Received" value={formatDay(b.received_at)} /><KV label="Manufactured" value={b.manufactured_on ? formatDay(b.manufactured_on) : null} /><KV label="Expiry" value={formatDay(b.expires_on)} /><KV label="Unit" value={b.unit} />
        <KV label="Total received" value={`${qty(b.initial_quantity)} ${b.unit ?? ""}`} /><KV label="Current quantity" value={`${qty(b.current_quantity)} ${b.unit ?? ""}`} /><KV label="Available for use" value={`${qty(b.available_quantity)} ${b.unit ?? ""}`} />
      </KVSection>

      {report && (
        <>
          <KVSection title="Recall Summary" hint="Generated from the actual administration records">
            <KV label="Total received" value={qty(report.summary.received)} /><KV label="Total used" value={qty(report.summary.total_used)} /><KV label="Remaining stock" value={qty(report.summary.remaining)} /><KV label="Patients who received it" value={report.summary.patients_affected} />
          </KVSection>
          <section className="dashboard-panel section-card">
            <div className="panel-heading"><div><h3>Patients who received this batch</h3><p>Only patients who actually received medicine from it (corrected or voided doses are excluded)</p></div></div>
            {report.items.length === 0 ? <p className="queue-description">No patient received medicine from this batch.</p> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Patient</th><th>Record no.</th><th>Contact</th><th>Medicine</th><th>Batch</th><th>Quantity</th><th>Administered</th><th>Nurse</th><th>Doctor</th><th>Treatment</th></tr></thead>
                  <tbody>{report.items.map((i) => <tr key={i.administration_id}><td>{i.patient}</td><td>{i.medical_record_number ?? "—"}</td><td>{i.contact ?? "—"}</td><td>{i.medicine}</td><td className="mono">{i.batch_number}</td><td>{qty(i.quantity)} {i.unit}</td><td>{formatDate(i.administered_at)}</td><td>{i.nurse}</td><td>{i.doctor}</td><td>{i.treatment ?? "—"}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
          <section className="dashboard-panel section-card">
            <div className="panel-heading"><div><h3>Follow-up actions</h3><p>Record notifications and clinical follow-up</p></div></div>
            {data.recall && data.recall.actions.length > 0 && <ol className="history-list">{data.recall.actions.map((a) => <li key={a.id}><div className="history-head"><strong>{a.action}</strong><span className="cell-sub">{formatDate(a.at)} · {a.by}</span></div></li>)}</ol>}
            <FormField id="follow" label="Record an action taken" icon={Calendar} value={follow} onChange={setFollow} />
            <div className="menu-actions"><button type="button" className="secondary-button" disabled={busy || follow.trim().length < 3} onClick={() => { setBusy(true); void onFollowUp(follow.trim()).then(() => setFollow("")).finally(() => setBusy(false)); }}>Add follow-up</button></div>
          </section>
        </>
      )}

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Transactions</h3><p>The permanent Drugbook history of this batch</p></div></div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Type</th><th>Added</th><th>Removed</th><th>Balance</th><th>Patient</th><th>By</th><th /></tr></thead>
            <tbody>
              {b.transactions.map((t) => (
                <tr key={t.id}>
                  <td>{formatDate(t.occurred_at)}</td><td>{typeLabel(t.type)}</td><td className="ledger-added">{t.quantity_added ? `+${qty(t.quantity_added)}` : ""}</td><td className="ledger-removed">{t.quantity_removed ? `−${qty(t.quantity_removed)}` : ""}</td>
                  <td>{qty(t.balance_after)}</td><td>{t.patient ?? "—"}</td><td>{t.performed_by}</td><td><Link to={`/admin/drugbook/ledger/${t.id}`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function Detail({ id }: { id: string }) {
  const toast = useToast();
  const [v, setV] = useState(0);
  const [target, setTarget] = useState<{ batch: Batch; action: "quarantine" | "release" | "recall" } | null>(null);
  const batch = useApi<BatchDetail>(`/drugbook/batches/${id}`, v);
  const recalled = batch.data?.status === "recalled";
  const report = useApi<RecallReport>(recalled ? `/drugbook/batches/${id}/recall-report` : null, v);
  if (batch.error) return <div className="form-message" role="alert">{batch.error} <Link to={BASE}>Back</Link></div>;
  if (!batch.data) return <p className="field-hint" role="status">Loading batch…</p>;
  return (
    <>
      <BatchDetailView data={batch.data} report={recalled ? report.data ?? null : null} onAction={(action) => setTarget({ batch: batch.data!, action })}
        onFollowUp={async (text) => { try { await request(`/drugbook/batches/${id}/recall/actions`, { method: "POST", body: { action: text } }); toast.success("Follow-up recorded."); setV((n) => n + 1); } catch (err) { toast.error(errorMessage(err)); } }} />
      <ActionModals target={target} onClose={() => setTarget(null)} onDone={() => { setTarget(null); setV((n) => n + 1); }} />
    </>
  );
}

export default function BatchManagement() {
  const { pathname } = useLocation();
  const id = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  return id ? <Detail id={id} /> : <List />;
}
