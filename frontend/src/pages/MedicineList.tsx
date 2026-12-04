import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Pill, Search } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { useFormValidation } from "../auth/useFormValidation";
import { maxLengthRule, optionalRule, textRule } from "../auth/validation";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import FormTextArea from "../components/FormTextArea";
import Pager from "../components/Pager";
import { useToast } from "../components/toast-context";
import { KV, KVSection } from "../prof/KV";
import { qty } from "../drugbook/format";
import type { Medicine, MedicineOptions, Paged } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";

const BASE = "/admin/medicines";
const numRule = (v: string) => (v.trim() === "" ? null : Number.isFinite(Number(v)) && Number(v) >= 0 ? null : "Enter a number (0 or more).");

interface TableProps { items: Medicine[]; onView: (m: Medicine) => void; onEdit: (m: Medicine) => void; onBatches: (m: Medicine) => void; onLedger: (m: Medicine) => void; onToggle: (m: Medicine) => void }

/** Medicine master list. Presentational. */
export function MedicineTable({ items, onView, onEdit, onBatches, onLedger, onToggle }: TableProps) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Medicine</th><th>Generic Name</th><th>Category</th><th>Strength</th><th>Dosage Form</th><th>Manufacturer</th><th>Available Stock</th><th>Minimum</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {items.map((m) => (
            <tr key={m.id} className={m.active ? undefined : "row-muted"}>
              <td><button type="button" className="link-button" onClick={() => onView(m)}>{m.name}</button>{m.brand_name && <small className="cell-sub">{m.brand_name}</small>}</td>
              <td>{m.generic_name ?? "—"}</td>
              <td>{m.category ?? "—"}</td>
              <td>{m.strength ?? "—"}</td>
              <td>{m.dosage_form ?? "—"}</td>
              <td>{m.manufacturer ?? "—"}</td>
              <td>{qty(m.total_available ?? 0)} {m.unit}{m.low_stock && <small className="menu-tag">Low</small>}</td>
              <td>{qty(m.min_stock_level)}</td>
              <td><span className={`status-badge ${m.active ? "status-completed" : "status-upcoming"}`}>{m.active ? "Active" : "Inactive"}</span></td>
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onView(m)}>View</button>
                <button type="button" className="secondary-button small" onClick={() => onEdit(m)}>Edit</button>
                <button type="button" className="secondary-button small" onClick={() => onBatches(m)}>Batches</button>
                <button type="button" className="secondary-button small" onClick={() => onLedger(m)}>Drugbook</button>
                <button type="button" className={`secondary-button small${m.active ? " danger" : ""}`} onClick={() => onToggle(m)}>{m.active ? "Deactivate" : "Activate"}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const toValues = (m?: Medicine) => ({
  name: m?.name ?? "", generic_name: m?.generic_name ?? "", brand_name: m?.brand_name ?? "", category: m?.category ?? "", strength: m?.strength ?? "", dosage_form: m?.dosage_form ?? "", unit: m?.unit ?? "",
  route: m?.route ?? "", manufacturer: m?.manufacturer ?? "", storage_instructions: m?.storage_instructions ?? "", description: m?.description ?? "", min_stock_level: m ? String(m.min_stock_level) : "0", reorder_level: m ? String(m.reorder_level) : "0",
});

/** Add / edit a medicine. Categories, dosage forms and routes come from the clinic's configurable options. */
export function MedicineForm({ medicine, options, hasStock, onSaved, onCancel }: { medicine?: Medicine; options: MedicineOptions; hasStock?: boolean; onSaved: () => void; onCancel: () => void }) {
  const toast = useToast();
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(toValues(medicine), {
    name: textRule(200), generic_name: optionalRule(maxLengthRule(200)), brand_name: optionalRule(maxLengthRule(200)), category: optionalRule(maxLengthRule(100)), strength: optionalRule(maxLengthRule(100)), dosage_form: optionalRule(maxLengthRule(100)),
    unit: textRule(40), route: optionalRule(maxLengthRule(60)), manufacturer: optionalRule(maxLengthRule(200)), storage_instructions: optionalRule(maxLengthRule(2000)), description: optionalRule(maxLengthRule(2000)), min_stock_level: numRule, reorder_level: numRule,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  type K = keyof typeof values;
  const f = (k: K) => ({ value: values[k], onChange: (v: string) => setField(k, v), onBlur: () => blurField(k), error: errors[k] });
  const opt = (a: string[]) => a.map((x) => ({ value: x, label: x }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !validateAll()) return;
    if (Number(values.reorder_level || 0) < Number(values.min_stock_level || 0)) { applyServerErrors({ reorder_level: "The reorder level cannot be below the minimum stock level." }); return; }
    setBusy(true); setMessage("");
    try {
      const body: Record<string, unknown> = {};
      for (const k of Object.keys(values) as K[]) { const v = values[k].trim(); if (k === "min_stock_level" || k === "reorder_level") body[k] = Number(v || 0); else if (v || medicine) body[k] = v; }
      await request(medicine ? `/medicines/${medicine.id}` : "/medicines", { method: medicine ? "PATCH" : "POST", body });
      toast.success(medicine ? "Medicine updated." : "Medicine added.");
      onSaved();
    } catch (err) {
      const msg = errorMessage(err);
      if (/already exists/.test(msg)) applyServerErrors({ name: msg }); else setMessage(msg);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Medicine details</h3></div></div>
        <div className="form-grid">
          <FormField id="name" label="Medicine name" icon={Pill} {...f("name")} />
          <FormField id="generic_name" label="Generic name" icon={Pill} {...f("generic_name")} />
          <FormField id="brand_name" label="Brand name (optional)" icon={Pill} {...f("brand_name")} />
          <FormSelect id="category" label="Category" value={values.category} options={opt(options.categories)} onChange={(v) => setField("category", v)} placeholder="Select category" />
          <FormField id="strength" label="Strength (e.g. 500mg)" icon={Pill} {...f("strength")} />
          <FormSelect id="dosage_form" label="Dosage form" value={values.dosage_form} options={opt(options.dosage_forms)} onChange={(v) => setField("dosage_form", v)} placeholder="Select form" />
          <FormField id="unit" label={hasStock ? "Unit of measurement (locked: stock exists)" : "Unit of measurement (e.g. tablet, ml)"} icon={Pill} disabled={hasStock} {...f("unit")} />
          <FormSelect id="route" label="Route of administration" value={values.route} options={opt(options.routes)} onChange={(v) => setField("route", v)} placeholder="Select route" />
          <FormField id="manufacturer" label="Manufacturer" icon={Pill} {...f("manufacturer")} />
        </div>
        <FormTextArea id="description" label="Description (optional)" rows={2} {...f("description")} />
        <FormTextArea id="storage_instructions" label="Storage instructions (optional)" rows={2} {...f("storage_instructions")} />
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Stock levels</h3><p>Used for low-stock alerts</p></div></div>
        <div className="form-grid">
          <FormField id="min_stock_level" label="Minimum stock level" icon={Pill} type="number" {...f("min_stock_level")} />
          <FormField id="reorder_level" label="Reorder level" icon={Pill} type="number" {...f("reorder_level")} />
        </div>
      </section>
      {message && <div className="form-message" role="alert">{message}</div>}
      <div className="menu-actions">
        <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : medicine ? "Save changes" : "Add medicine"}</button>
      </div>
    </form>
  );
}

function Header({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="dashboard-welcome"><div><h1>{title}</h1><p>{text}</p></div>{action && <div className="page-actions">{action}</div>}</div>;
}

function ListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [low, setLow] = useState("");
  const [page, setPage] = useState(1);
  const [v, setV] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [searchInput]);
  const { data, error, loading } = useApi<Paged<Medicine>>(`/medicines${qs({ search, category, status, stock: low, page, limit: 10 })}`, v);
  const opts = useApi<MedicineOptions>("/medicines/options");
  const toggle = async (m: Medicine) => {
    if (m.active && !window.confirm(`Deactivate ${m.name}? Its stock and history are kept, but it cannot be received or prescribed.`)) return;
    try { await request(`/medicines/${m.id}/${m.active ? "deactivate" : "activate"}`, { method: "POST" }); toast.success(m.active ? "Medicine deactivated." : "Medicine activated."); setV((n) => n + 1); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <>
      <Header title="Medicine List" text="The medicines your clinic uses. A medicine with stock or history is deactivated, never deleted." action={<Link to={`${BASE}/add`} className="primary-button button-link">Add Medicine</Link>} />
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <div className="dashboard-search list-search"><Search size={18} /><input placeholder="Search by name, generic name or manufacturer…" aria-label="Search medicines" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></div>
          <select className="form-select" aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{opts.data?.categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <select className="form-select" aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
          <select className="form-select" aria-label="Stock level" value={low} onChange={(e) => { setLow(e.target.value); setPage(1); }}><option value="">Any stock level</option><option value="low">Low stock only</option></select>
        </div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No medicines match these filters.</p> : (
          <>
            <MedicineTable items={data.items} onView={(m) => navigate(`${BASE}/${m.id}`)} onEdit={(m) => navigate(`${BASE}/${m.id}?edit=1`)} onBatches={(m) => navigate(`/admin/drugbook/batches?medicine_id=${m.id}`)} onLedger={(m) => navigate(`/admin/drugbook/ledger?medicine_id=${m.id}`)} onToggle={(m) => void toggle(m)} />
            <Pager page={page} total={data.total} limit={data.limit} noun="medicine" loading={loading} onPage={setPage} />
          </>
        ))}
      </section>
    </>
  );
}

function AddPage() {
  const navigate = useNavigate();
  const opts = useApi<MedicineOptions>("/medicines/options");
  if (opts.error) return <div className="form-message" role="alert">{opts.error}</div>;
  if (!opts.data) return <p className="field-hint" role="status">Loading…</p>;
  return (<><Header title="Add Medicine" text="Add a medicine to your clinic's master list. Stock is added separately under Stock Received." /><MedicineForm options={opts.data} onSaved={() => navigate(BASE)} onCancel={() => navigate(BASE)} /></>);
}

function DetailPage({ id }: { id: string }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [v, setV] = useState(0);
  const [editing, setEditing] = useState(new URLSearchParams(search).get("edit") === "1");
  const med = useApi<Medicine>(`/medicines/${id}`, v);
  const opts = useApi<MedicineOptions>("/medicines/options");
  if (med.error) return <div className="form-message" role="alert">{med.error} <Link to={BASE}>Back</Link></div>;
  if (!med.data || !opts.data) return <p className="field-hint" role="status">Loading…</p>;
  const m = med.data;
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to Medicine List</Link>
          <h1>{m.name}</h1>
          <p><span className={`status-badge ${m.active ? "status-completed" : "status-upcoming"}`}>{m.active ? "Active" : "Inactive"}</span> <span className="cell-sub inline">{[m.strength, m.dosage_form].filter(Boolean).join(" · ")}</span></p>
        </div>
        <div className="page-actions">
          <button type="button" className="secondary-button" onClick={() => navigate(`/admin/drugbook/batches?medicine_id=${m.id}`)}>View batches</button>
          <button type="button" className="secondary-button" onClick={() => navigate(`/admin/drugbook/ledger?medicine_id=${m.id}`)}>Drugbook history</button>
          <button type="button" className="secondary-button" onClick={() => setEditing((x) => !x)}>{editing ? "Close editor" : "Edit"}</button>
        </div>
      </div>
      {editing && <MedicineForm medicine={m} options={opts.data} hasStock={(m.batches ?? 0) > 0} onSaved={() => { setEditing(false); setV((n) => n + 1); }} onCancel={() => setEditing(false)} />}
      <KVSection title="Medicine Details">
        <KV label="Generic name" value={m.generic_name} /><KV label="Brand name" value={m.brand_name} /><KV label="Category" value={m.category} /><KV label="Strength" value={m.strength} />
        <KV label="Dosage form" value={m.dosage_form} /><KV label="Unit" value={m.unit} /><KV label="Route" value={m.route} /><KV label="Manufacturer" value={m.manufacturer} />
        <KV label="Storage instructions" value={m.storage_instructions} wide /><KV label="Description" value={m.description} wide />
      </KVSection>
      <KVSection title="Stock">
        <KV label="Available (usable batches)" value={`${qty(m.total_available ?? 0)} ${m.unit ?? ""}`} /><KV label="Batches" value={m.batches} /><KV label="Minimum level" value={qty(m.min_stock_level)} /><KV label="Reorder level" value={qty(m.reorder_level)} />
      </KVSection>
    </>
  );
}

export default function MedicineListEntry() {
  const { pathname } = useLocation();
  const seg = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  if (seg === "add") return <AddPage />;
  return seg ? <DetailPage id={seg} /> : <ListPage />;
}
