import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDate } from "../clinic/format";
import Pager from "../components/Pager";
import ReasonModal from "../components/ReasonModal";
import { useToast } from "../components/toast-context";
import { LEDGER_TYPES, qty, typeLabel } from "../drugbook/format";
import type { Integrity, LedgerDetail, LedgerEntry, Medicine, Paged } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";
import { KV, KVSection } from "../prof/KV";

const BASE = "/admin/drugbook/ledger";

/** The ledger. There is deliberately no Edit or Delete action: the only correction is a reversal. Presentational. */
export function LedgerTable({ items, onOpen }: { items: LedgerEntry[]; onOpen: (e: LedgerEntry) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Txn</th><th>Date and Time</th><th>Medicine</th><th>Batch</th><th>Type</th><th>Added</th><th>Removed</th><th>Balance After</th><th>Patient</th><th>Performed By</th><th>Reference</th><th /></tr></thead>
        <tbody>
          {items.map((e) => (
            <tr key={e.id} className={e.reversed_by ? "row-muted" : undefined}>
              <td className="mono">#{e.seq}</td>
              <td>{formatDate(e.occurred_at)}</td>
              <td>{e.medicine}{e.strength && <small className="cell-sub">{e.strength}</small>}</td>
              <td className="mono">{e.batch_number}</td>
              <td>{typeLabel(e.type)}{e.reversed_by && <small className="menu-tag">Reversed</small>}{e.correction_of && <small className="menu-tag">Reversal</small>}</td>
              <td className="ledger-added">{e.quantity_added ? `+${qty(e.quantity_added)}` : ""}</td>
              <td className="ledger-removed">{e.quantity_removed ? `−${qty(e.quantity_removed)}` : ""}</td>
              <td>{qty(e.balance_after)} {e.unit}</td>
              <td>{e.patient ?? "—"}</td>
              <td>{e.performed_by}{e.performed_by_role && <small className="cell-sub">{e.performed_by_role}</small>}</td>
              <td className="mono">{e.reference ?? "—"}</td>
              <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => onOpen(e)}>Details</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function IntegrityPanel({ result }: { result: Integrity }) {
  const ok = result.chain.ok && result.reconciliation.ok;
  return (
    <div className={`alert-panel ${ok ? "integrity-ok" : "integrity-bad"}`} role="status">
      {ok ? <ShieldCheck size={22} /> : <ShieldAlert size={22} />}
      <div>
        <strong>{ok ? "The ledger is intact" : "Problems were found"}</strong>
        <p className="cell-sub">{result.chain.checked} transactions and {result.reconciliation.batches_checked} batches checked on {formatDate(result.checked_at)}. {ok ? "Every hash links to the previous entry and every balance matches the ledger." : "Nothing was changed: review the findings below."}</p>
        {result.chain.issues.length > 0 && <ul className="plain-list">{result.chain.issues.slice(0, 8).map((i, n) => <li key={n}>Entry #{i.seq ?? "?"}: {i.problem}</li>)}</ul>}
        {result.reconciliation.balance_mismatches.length > 0 && <ul className="plain-list">{result.reconciliation.balance_mismatches.map((m) => <li key={m.batch_id}>{m.medicine} batch {m.batch_number}: balance shows {m.maintained} but the ledger says {m.from_ledger}</li>)}</ul>}
      </div>
    </div>
  );
}

function List() {
  const navigate = useNavigate();
  const toast = useToast();
  const { search: urlSearch } = useLocation();
  const [medicine, setMedicine] = useState(new URLSearchParams(urlSearch).get("medicine_id") ?? "");
  const [batch, setBatch] = useState("");
  const [batchInput, setBatchInput] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [check, setCheck] = useState<Integrity | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => { setBatch(batchInput.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [batchInput]);
  const meds = useApi<Paged<Medicine>>("/medicines?limit=100");
  const { data, error, loading } = useApi<Paged<LedgerEntry>>(`/drugbook/ledger${qs({ medicine_id: medicine, batch_number: batch, type, from, to, page, limit: 15 })}`);
  const verify = async () => {
    setChecking(true);
    try { const { data: r } = await request<Integrity>("/drugbook/integrity"); setCheck(r); } catch (err) { toast.error(errorMessage(err)); } finally { setChecking(false); }
  };
  return (
    <>
      <div className="dashboard-welcome">
        <div><h1>Drugbook / Transaction Ledger</h1><p>Every stock change, permanently. Posted transactions cannot be edited or deleted: mistakes are fixed by a reversal that points at the original.</p></div>
        <div className="page-actions"><button type="button" className="secondary-button" disabled={checking} onClick={() => void verify()}>{checking ? "Checking…" : "Verify ledger integrity"}</button></div>
      </div>
      {check && <IntegrityPanel result={check} />}
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <select className="form-select" aria-label="Medicine" value={medicine} onChange={(e) => { setMedicine(e.target.value); setPage(1); }}><option value="">All medicines</option>{meds.data?.items.map((m) => <option key={m.id} value={m.id}>{m.name}{m.strength ? ` ${m.strength}` : ""}</option>)}</select>
          <input className="standalone-input toolbar-input" placeholder="Batch number" aria-label="Batch number" value={batchInput} onChange={(e) => setBatchInput(e.target.value)} />
          <select className="form-select" aria-label="Transaction type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All transaction types</option>{LEDGER_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select>
          <input className="standalone-input toolbar-input" type="date" aria-label="From date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <input className="standalone-input toolbar-input" type="date" aria-label="To date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No transactions match these filters.</p> : (
          <>
            <LedgerTable items={data.items} onOpen={(e) => navigate(`${BASE}/${e.id}`)} />
            <Pager page={page} total={data.total} limit={data.limit} noun="transaction" loading={loading} onPage={setPage} />
          </>
        ))}
      </section>
    </>
  );
}

/** One transaction with its whole correction history. Presentational. */
export function LedgerDetailView({ data, onReverse }: { data: LedgerDetail; onReverse: () => void }) {
  const e = data.entry;
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to the Drugbook</Link>
          <h1>Transaction #{e.seq}</h1>
          <p>{typeLabel(e.type)} <span className="cell-sub inline">{e.medicine} · batch {e.batch_number}</span></p>
        </div>
        <div className="page-actions">{data.can_reverse && <button type="button" className="secondary-button danger" onClick={onReverse}>Reverse this transaction</button>}</div>
      </div>
      <KVSection title="Transaction">
        <KV label="Date and time" value={formatDate(e.occurred_at)} /><KV label="Recorded" value={formatDate(e.recorded_at)} /><KV label="Type" value={typeLabel(e.type)} /><KV label="Medicine" value={`${e.medicine}${e.strength ? ` ${e.strength}` : ""}`} />
        <KV label="Batch" value={e.batch_number} /><KV label="Quantity added" value={e.quantity_added ? `+${qty(e.quantity_added)} ${e.unit}` : "—"} /><KV label="Quantity removed" value={e.quantity_removed ? `−${qty(e.quantity_removed)} ${e.unit}` : "—"} />
        <KV label="Balance before" value={`${qty(e.balance_before)} ${e.unit}`} /><KV label="Balance after" value={`${qty(e.balance_after)} ${e.unit}`} /><KV label="Patient" value={e.patient} />
        <KV label="Performed by" value={`${e.performed_by ?? ""}${e.performed_by_role ? ` (${e.performed_by_role})` : ""}`} /><KV label="Reference" value={e.reference} /><KV label="Reason / notes" value={e.reason} wide />
      </KVSection>
      <KVSection title="Tamper-evidence" hint="Each entry's hash includes the previous entry's hash">
        <KV label="Entry hash" value={<span className="mono">{data.full_hash}</span>} wide /><KV label="Previous entry hash" value={<span className="mono">{data.previous_hash ?? "(first entry)"}</span>} wide />
      </KVSection>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Correction history</h3><p>The original and any reversal stay visible permanently</p></div></div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Role</th><th>Txn</th><th>Date</th><th>Type</th><th>Added</th><th>Removed</th><th>Balance</th><th>By</th><th>Reason</th></tr></thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id} className={h.role_in_history === "this" ? "row-current" : undefined}>
                  <td>{h.role_in_history === "this" ? "This entry" : h.role_in_history === "reversal" ? "Reversal" : "Original"}</td><td className="mono">#{h.seq}</td><td>{formatDate(h.occurred_at)}</td><td>{typeLabel(h.type)}</td>
                  <td className="ledger-added">{h.quantity_added ? `+${qty(h.quantity_added)}` : ""}</td><td className="ledger-removed">{h.quantity_removed ? `−${qty(h.quantity_removed)}` : ""}</td><td>{qty(h.balance_after)}</td><td>{h.performed_by}</td><td>{h.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.administration && <p className="cell-sub">Linked administration: {qty(data.administration.quantity)} given on {formatDate(data.administration.administered_at)} · <Link to={`/admin/treatments/${data.administration.treatment_id}`}>open the treatment</Link></p>}
        {!data.can_reverse && <p className="cell-sub"><CheckCircle2 size={13} /> This entry cannot be reversed{e.reversed_by ? " because it already has been" : e.event_type === "correction" ? " because it is itself a reversal" : ""}.</p>}
      </section>
    </>
  );
}

function Detail({ id }: { id: string }) {
  const toast = useToast();
  const [v, setV] = useState(0);
  const [open, setOpen] = useState(false);
  const d = useApi<LedgerDetail>(`/drugbook/ledger/${id}`, v);
  if (d.error) return <div className="form-message" role="alert">{d.error} <Link to={BASE}>Back</Link></div>;
  if (!d.data) return <p className="field-hint" role="status">Loading transaction…</p>;
  return (
    <>
      <LedgerDetailView data={d.data} onReverse={() => setOpen(true)} />
      {open && (
        <ReasonModal title="Reverse transaction" danger submitLabel="Post reversal" label="Reason for the correction (required)" onClose={() => setOpen(false)}
          intro="A new reversal entry is posted that undoes this transaction and points at it. The original is kept exactly as it is."
          onSubmit={async (reason) => { await request(`/drugbook/ledger/${id}/reverse`, { method: "POST", body: { reason } }); toast.success("Reversal posted."); setOpen(false); setV((n) => n + 1); }} />
      )}
    </>
  );
}

export default function DrugbookLedger() {
  const { pathname } = useLocation();
  const id = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  return id ? <Detail id={id} /> : <List />;
}
