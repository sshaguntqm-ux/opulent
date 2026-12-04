import { useState } from "react";
import { downloadCsv } from "../drugbook/csv";
import { LEDGER_TYPES, REPORTS, typeLabel } from "../drugbook/format";
import type { Medicine, Paged, Report } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";


export function ReportTable({ report }: { report: Report }) {
  if (report.items.length === 0) return <p className="queue-description">No data for these filters.</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr>{report.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
        <tbody>{report.items.map((row, n) => <tr key={n}>{report.columns.map((c) => <td key={c.key}>{row[c.key] === null || row[c.key] === undefined || row[c.key] === "" ? "—" : String(row[c.key])}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function StockReports() {
  const [name, setName] = useState<string>("stock");
  const [medicine, setMedicine] = useState("");
  const [batch, setBatch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState("");
  const meds = useApi<Paged<Medicine>>("/medicines?limit=100");
  const { data, error, loading } = useApi<Report>(`/drugbook/reports/${name}${qs({ medicine_id: medicine, batch_number: batch, from, to, type })}`);
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Stock Reports</h1><p>Generated live from the ledger and administration records.</p></div></div>
      <section className="dashboard-panel">
        <div className="role-tabs" role="tablist" aria-label="Reports">
          {REPORTS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={name === k} className={`role-tab${name === k ? " active" : ""}`} onClick={() => setName(k)}>{l}</button>)}
        </div>
        <div className="list-toolbar">
          <select className="form-select" aria-label="Medicine" value={medicine} onChange={(e) => setMedicine(e.target.value)}><option value="">All medicines</option>{meds.data?.items.map((m) => <option key={m.id} value={m.id}>{m.name}{m.strength ? ` ${m.strength}` : ""}</option>)}</select>
          <input className="standalone-input toolbar-input" placeholder="Batch number" aria-label="Batch number" value={batch} onChange={(e) => setBatch(e.target.value)} />
          <input className="standalone-input toolbar-input" type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input className="standalone-input toolbar-input" type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} />
          {(name === "transactions" || name === "adjustments") && <select className="form-select" aria-label="Transaction type" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{LEDGER_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select>}
          {data && data.items.length > 0 && <button type="button" className="secondary-button" onClick={() => downloadCsv(data)}>Download CSV</button>}
        </div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && <><h3 className="report-title">{data.title}{loading ? " · updating…" : ""}</h3><ReportTable report={data} /></>}
      </section>
    </>
  );
}
