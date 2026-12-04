import { useState } from "react";
import { Search } from "lucide-react";
import { formatDay } from "../clinic/format";
import BatchBadge from "../drugbook/BatchBadge";
import { qty } from "../drugbook/format";
import type { EligibleBatch, Medicine } from "../drugbook/types";
import { useApi } from "../hooks/useApi";

export function AvailableTable({ items, onOpen }: { items: Medicine[]; onOpen: (m: Medicine) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Medicine</th><th>Generic Name</th><th>Strength</th><th>Dosage Form</th><th>Route</th><th>Available</th><th /></tr></thead>
        <tbody>
          {items.map((m) => (
            <tr key={m.id}>
              <td>{m.name}</td><td>{m.generic_name ?? "—"}</td><td>{m.strength ?? "—"}</td><td>{m.dosage_form ?? "—"}</td><td>{m.route ?? "—"}</td>
              <td>{qty(m.total_available ?? 0)} {m.unit}{(m.total_available ?? 0) === 0 && <small className="menu-tag">Out of stock</small>}</td>
              <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => onOpen(m)}>View batches</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Batches({ medicine, onClose }: { medicine: Medicine; onClose: () => void }) {
  const { data, error } = useApi<{ items: EligibleBatch[] }>(`/medicines/${medicine.id}/batches/eligible`);
  return (
    <section className="dashboard-panel section-card">
      <div className="panel-heading"><div><h3>{medicine.name}: usable batches</h3><p>Earliest expiry first. Expired, recalled, quarantined and empty batches are not shown.</p></div><button type="button" className="secondary-button small" onClick={onClose}>Close</button></div>
      {error && <div className="form-message" role="alert">{error}</div>}
      {data && (data.items.length === 0 ? <p className="queue-description">No usable batch in stock.</p> : (
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Batch</th><th>Manufacturer</th><th>Expiry</th><th>Available</th><th>Status</th></tr></thead>
            <tbody>{data.items.map((b) => <tr key={b.id}><td className="mono">{b.batch_number}</td><td>{b.manufacturer ?? "—"}</td><td>{formatDay(b.expires_on)}</td><td>{qty(b.available)} {b.unit}</td><td><BatchBadge status={b.status} /></td></tr>)}</tbody>
          </table>
        </div>
      ))}
    </section>
  );
}

export default function AvailableMedicines() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Medicine | null>(null);
  const { data, error } = useApi<{ items: Medicine[] }>("/medicines/available");
  const items = (data?.items ?? []).filter((m) => `${m.name} ${m.generic_name ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Available Medicines</h1><p>Medicines in stock at your clinic.</p></div></div>
      <section className="dashboard-panel">
        <div className="list-toolbar"><div className="dashboard-search list-search"><Search size={18} /><input placeholder="Search medicines…" aria-label="Search medicines" value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (items.length === 0 ? <p className="queue-description">No medicines found.</p> : <AvailableTable items={items} onOpen={setOpen} />)}
      </section>
      {open && <Batches medicine={open} onClose={() => setOpen(null)} />}
    </>
  );
}
