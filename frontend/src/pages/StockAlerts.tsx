import { useState } from "react";
import { Link } from "react-router-dom";
import { qty } from "../drugbook/format";
import BatchBadge from "../drugbook/BatchBadge";
import type { BatchStatus, Report } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";

export function LowStockTable({ items }: { items: Record<string, unknown>[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Medicine</th><th>Available</th><th>Minimum</th><th>Reorder level</th><th>Alert</th><th /></tr></thead>
        <tbody>{items.map((i, n) => (
          <tr key={n}>
            <td>{String(i.name)}</td><td>{qty(Number(i.available))} {String(i.unit ?? "")}</td><td>{qty(Number(i.min))}</td><td>{qty(Number(i.reorder))}</td>
            <td><span className={`status-badge ${i.level === "BELOW MINIMUM" ? "status-rejected" : "status-pending"}`}>{i.level === "BELOW MINIMUM" ? "Below minimum" : "At reorder level"}</span></td>
            <td className="cell-actions"><Link to="/admin/drugbook/receipts" className="secondary-button small button-link">Receive stock</Link></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function LowStockAlerts() {
  const { data, error } = useApi<Report>("/drugbook/reports/low-stock");
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Low Stock Alerts</h1><p>Medicines whose usable stock is at or below their configured minimum or reorder level.</p></div></div>
      <section className="dashboard-panel">
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No medicine is low on stock.</p> : <LowStockTable items={data.items} />)}
      </section>
    </>
  );
}

export function ExpiryTable({ items }: { items: Record<string, unknown>[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Medicine</th><th>Batch</th><th>Expiry</th><th>Days left</th><th>Quantity</th><th>Status</th><th /></tr></thead>
        <tbody>{items.map((i, n) => (
          <tr key={n}>
            <td>{String(i.medicine)}</td><td className="mono">{String(i.batch_number)}</td><td>{String(i.expires_on)}</td>
            <td>{Number(i.days_left) < 0 ? <span className="status-badge status-rejected">Expired {Math.abs(Number(i.days_left))} days ago</span> : `${String(i.days_left)} days`}</td>
            <td>{qty(Number(i.current_quantity))} {String(i.unit ?? "")}</td><td><BatchBadge status={i.status as BatchStatus} /></td>
            <td className="cell-actions"><Link to={`/admin/drugbook/batches/${String(i.id)}`} className="secondary-button small button-link">Open batch</Link></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function ExpiryManagement() {
  const [days, setDays] = useState("30");
  const { data, error } = useApi<Report>(`/drugbook/reports/expiry${qs({ expiring_days: days })}`);
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Expiry Management</h1><p>Expired and soon-to-expire batches that still hold stock. Expired stock is never offered for administration and is never deleted: write it off from the Drugbook.</p></div></div>
      <section className="dashboard-panel">
        <div className="list-toolbar">
          <select className="form-select" aria-label="Expiring within" value={days} onChange={(e) => setDays(e.target.value)}>
            {["30", "60", "90", "180"].map((d) => <option key={d} value={d}>Expired or expiring within {d} days</option>)}
          </select>
        </div>
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No batches are expired or expiring in this period.</p> : <ExpiryTable items={data.items} />)}
      </section>
    </>
  );
}
