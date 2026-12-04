import { useRef, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import { formatDate, formatDay } from "../clinic/format";
import FormField from "../components/FormField";
import FormTextArea from "../components/FormTextArea";
import Pager from "../components/Pager";
import { useToast } from "../components/toast-context";
import { qty, newKey } from "../drugbook/format";
import type { Medicine, Paged, Receipt } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";
import { Boxes, Calendar, Hash } from "lucide-react";

interface Line { medication_id: string; batch_number: string; manufacturer: string; manufactured_on: string; expires_on: string; quantity: string; unit_cost: string }
const blank = (): Line => ({ medication_id: "", batch_number: "", manufacturer: "", manufactured_on: "", expires_on: "", quantity: "", unit_cost: "" });
const today = () => new Date().toISOString().slice(0, 10);

/** Receipt form: one or more batches, each stored and tracked separately. */
export function ReceiptForm({ medicines, onSaved }: { medicines: Medicine[]; onSaved: () => void }) {
  const toast = useToast();
  const [head, setHead] = useState({ supplier: "", supplier_document_number: "", received_at: today(), storage_location: "Main store", notes: "" });
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newKey);
  const med = (id: string) => medicines.find((m) => m.id === id);
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found: Record<string, string> = {};
    if (!head.received_at) found.received_at = "Enter the received date.";
    else if (head.received_at > today()) found.received_at = "The received date cannot be in the future.";
    lines.forEach((l, i) => {
      if (!l.medication_id) found[`m${i}`] = "Choose a medicine.";
      if (!l.batch_number.trim()) found[`b${i}`] = "Enter the batch number.";
      if (!l.expires_on) found[`e${i}`] = "Enter the expiry date."; else if (l.expires_on < today()) found[`e${i}`] = "This batch has already expired.";
      if (!(Number(l.quantity) > 0)) found[`q${i}`] = "Enter a quantity above zero.";
      if (l.manufactured_on && l.expires_on && l.manufactured_on > l.expires_on) found[`d${i}`] = "Manufacture date is after the expiry date.";
    });
    setErrors(found);
    if (Object.keys(found).length) { setMessage("Please fix the highlighted fields."); return; }
    setBusy(true); setMessage("");
    try {
      const body = {
        supplier: head.supplier.trim() || undefined, supplier_document_number: head.supplier_document_number.trim() || undefined, received_at: head.received_at, storage_location: head.storage_location.trim() || undefined, notes: head.notes.trim() || undefined, idempotency_key: key,
        items: lines.map((l) => ({ medication_id: l.medication_id, batch_number: l.batch_number.trim(), manufacturer: l.manufacturer.trim() || undefined, manufactured_on: l.manufactured_on || undefined, expires_on: l.expires_on, quantity: Number(l.quantity), unit: med(l.medication_id)?.unit ?? undefined, unit_cost: l.unit_cost ? Number(l.unit_cost) : undefined })),
      };
      const { message: m } = await request("/drugbook/receipts", { method: "POST", body });
      toast.success(m);
      setLines([blank()]); setHead((h) => ({ ...h, supplier_document_number: "", notes: "" })); setKey(newKey());
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Delivery</h3></div></div>
        <div className="form-grid">
          <FormField id="supplier" label="Supplier" icon={Boxes} value={head.supplier} onChange={(v) => setHead({ ...head, supplier: v })} />
          <FormField id="supplier_document_number" label="Invoice / reference number" icon={Hash} value={head.supplier_document_number} onChange={(v) => setHead({ ...head, supplier_document_number: v })} />
          <FormField id="received_at" label="Received date" icon={Calendar} type="date" value={head.received_at} onChange={(v) => setHead({ ...head, received_at: v })} error={errors.received_at} />
          <FormField id="storage_location" label="Storage location" icon={Boxes} value={head.storage_location} onChange={(v) => setHead({ ...head, storage_location: v })} />
        </div>
        <FormTextArea id="notes" label="Notes (optional)" rows={2} value={head.notes} onChange={(v) => setHead({ ...head, notes: v })} />
      </section>
      {lines.map((l, i) => (
        <section className="dashboard-panel section-card" key={i}>
          <div className="panel-heading">
            <div><h3>Batch {i + 1}</h3></div>
            {lines.length > 1 && <button type="button" className="icon-button danger" aria-label={`Remove batch ${i + 1}`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}><Trash2 size={15} /></button>}
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor={`m${i}`}>Medicine</label>
              <select id={`m${i}`} className={`form-select${errors[`m${i}`] ? " invalid" : ""}`} value={l.medication_id} onChange={(e) => setLine(i, { medication_id: e.target.value })}>
                <option value="">Select medicine…</option>
                {medicines.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}{m.strength ? ` ${m.strength}` : ""}{m.dosage_form ? ` (${m.dosage_form})` : ""}</option>)}
              </select>
              {errors[`m${i}`] && <span className="field-error" role="alert">{errors[`m${i}`]}</span>}
            </div>
            <FormField id={`b${i}`} label="Batch number" icon={Hash} value={l.batch_number} onChange={(v) => setLine(i, { batch_number: v })} error={errors[`b${i}`]} />
            <FormField id={`mf${i}`} label="Manufacturer" icon={Boxes} value={l.manufacturer || (med(l.medication_id)?.manufacturer ?? "")} onChange={(v) => setLine(i, { manufacturer: v })} />
            <FormField id={`md${i}`} label="Manufacture date (optional)" icon={Calendar} type="date" value={l.manufactured_on} onChange={(v) => setLine(i, { manufactured_on: v })} error={errors[`d${i}`]} />
            <FormField id={`e${i}`} label="Expiry date" icon={Calendar} type="date" value={l.expires_on} onChange={(v) => setLine(i, { expires_on: v })} error={errors[`e${i}`]} />
            <FormField id={`q${i}`} label={`Quantity received${med(l.medication_id)?.unit ? ` (${med(l.medication_id)!.unit})` : ""}`} icon={Boxes} type="number" value={l.quantity} onChange={(v) => setLine(i, { quantity: v })} error={errors[`q${i}`]} />
            <FormField id={`c${i}`} label="Purchase price per unit (optional)" icon={Boxes} type="number" value={l.unit_cost} onChange={(v) => setLine(i, { unit_cost: v })} />
          </div>
        </section>
      ))}
      <button type="button" className="secondary-button small" onClick={() => setLines((ls) => [...ls, blank()])}><Plus size={14} /> Add another batch</button>
      {message && <div className="form-message" role="alert">{message}</div>}
      <div className="menu-actions"><button type="submit" className="primary-button" disabled={busy}>{busy ? "Recording…" : "Record stock receipt"}</button></div>
    </form>
  );
}

export function ReceiptTable({ items, onAttach, onDownload }: { items: Receipt[]; onAttach: (r: Receipt, f: File) => void; onDownload: (r: Receipt) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<Receipt | null>(null);
  return (
    <div className="table-scroll">
      <input ref={input} type="file" hidden accept=".pdf,.jpg,.jpeg,.png" aria-label="Attach receipt document" onChange={(e) => { const f = e.target.files?.[0]; if (f && target) onAttach(target, f); e.target.value = ""; }} />
      <table className="data-table">
        <thead><tr><th>Received</th><th>Supplier</th><th>Reference</th><th>Medicines / batches</th><th>Received by</th><th>Document</th></tr></thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.id}>
              <td>{formatDate(r.received_at)}</td><td>{r.supplier ?? "—"}</td><td>{r.reference ?? "—"}</td>
              <td>{r.items.map((i, n) => <div key={n}>{i.medicine}{i.strength ? ` ${i.strength}` : ""} · <strong>{i.batch_number}</strong> · {qty(i.quantity)} {i.unit} · exp {formatDay(i.expires_on)}</div>)}</td>
              <td>{r.received_by ?? "—"}</td>
              <td className="cell-actions">
                {r.document ? <button type="button" className="secondary-button small" onClick={() => onDownload(r)}>{r.document.name}</button> : <button type="button" className="secondary-button small" onClick={() => { setTarget(r); input.current?.click(); }}><Upload size={14} /> Attach</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StockReceived() {
  const toast = useToast();
  const [v, setV] = useState(0);
  const [page, setPage] = useState(1);
  const meds = useApi<Paged<Medicine>>("/medicines?limit=100&status=active");
  const rec = useApi<Paged<Receipt>>(`/drugbook/receipts${qs({ page, limit: 8 })}`, v);
  const attach = async (r: Receipt, file: File) => {
    try { const form = new FormData(); form.append("file", file); await request(`/drugbook/receipts/${r.id}/document`, { method: "POST", form }); toast.success("Document attached."); setV((n) => n + 1); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Stock Received</h1><p>Record medicine delivered to the clinic. Each receipt creates a permanent entry in the Drugbook and cannot be edited afterwards.</p></div></div>
      {meds.error && <div className="form-message" role="alert">{meds.error}</div>}
      {!meds.data && !meds.error && <p className="field-hint" role="status">Loading…</p>}
      {meds.data && meds.data.items.length === 0 && <p className="queue-description">Add a medicine first (Medicine List → Add Medicine).</p>}
      {meds.data && meds.data.items.length > 0 && <ReceiptForm medicines={meds.data.items} onSaved={() => setV((n) => n + 1)} />}
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Recent receipts</h3></div></div>
        {rec.error && <div className="form-message" role="alert">{rec.error}</div>}
        {rec.data && (rec.data.items.length === 0 ? <p className="queue-description">Nothing received yet.</p> : (
          <>
            <ReceiptTable items={rec.data.items} onAttach={(r, f) => void attach(r, f)} onDownload={(r) => void downloadFile(`/drugbook/receipts/${r.id}/document`).then(({ blob, filename }) => saveBlob(blob, filename))} />
            <Pager page={page} total={rec.data.total} limit={rec.data.limit} noun="receipt" loading={rec.loading} onPage={setPage} />
          </>
        ))}
      </section>
    </>
  );
}
