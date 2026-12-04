import { AlertTriangle, Boxes, CalendarClock, PackageCheck, ShieldAlert, Pill } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate } from "../clinic/format";
import { qty } from "../drugbook/format";
import type { Dashboard, Report } from "../drugbook/types";
import { useApi } from "../hooks/useApi";

function Card({ icon: Icon, label, value, tone, to }: { icon: typeof Pill; label: string; value: number | string; tone?: "warn" | "bad"; to?: string }) {
  const body = (
    <div className={`stat-tile${tone ? ` stat-${tone}` : ""}`}>
      <Icon size={20} /><div><strong>{value}</strong><span>{label}</span></div>
    </div>
  );
  return to ? <Link to={to} className="stat-link">{body}</Link> : body;
}

/** Stock overview. Presentational. */
export function StockOverview({ dash, stock }: { dash: Dashboard; stock: Report }) {
  return (
    <>
      <div className="stat-grid">
        <Card icon={Pill} label="Total medicines" value={dash.total_medicines} to="/admin/medicines" />
        <Card icon={Boxes} label="Total available stock" value={qty(dash.total_available_stock)} />
        <Card icon={AlertTriangle} label="Low stock medicines" value={dash.low_stock_medicines} tone={dash.low_stock_medicines ? "warn" : undefined} to="/admin/drugbook/low-stock" />
        <Card icon={CalendarClock} label="Expiring soon (30 days)" value={dash.expiring_soon_batches} tone={dash.expiring_soon_batches ? "warn" : undefined} to="/admin/drugbook/expiry" />
        <Card icon={ShieldAlert} label="Expired batches with stock" value={dash.expired_batches} tone={dash.expired_batches ? "bad" : undefined} to="/admin/drugbook/expiry" />
        <Card icon={ShieldAlert} label="Recalled batches" value={dash.recalled_batches} tone={dash.recalled_batches ? "bad" : undefined} to="/admin/drugbook/batches?status=recalled" />
        <Card icon={PackageCheck} label="Quarantined batches" value={dash.quarantined_batches} tone={dash.quarantined_batches ? "warn" : undefined} to="/admin/drugbook/batches?status=quarantined" />
      </div>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Stock by medicine</h3><p>Usable stock only: expired, recalled and quarantined batches are not counted</p></div></div>
        {stock.items.length === 0 ? <p className="queue-description">No medicines yet. Add one under Medicine List.</p> : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Medicine</th><th>Strength</th><th>Form</th><th>Available</th><th>Minimum</th><th>Reorder level</th><th>Stock level</th><th>Batches</th></tr></thead>
              <tbody>
                {stock.items.map((i, n) => (
                  <tr key={n}>
                    <td>{String(i.name)}</td><td>{String(i.strength ?? "—")}</td><td>{String(i.dosage_form ?? "—")}</td><td>{qty(Number(i.available))} {String(i.unit ?? "")}</td>
                    <td>{qty(Number(i.min))}</td><td>{qty(Number(i.reorder))}</td>
                    <td><span className={`status-badge ${i.flag === "LOW" ? "status-rejected" : i.flag === "REORDER" ? "status-pending" : "status-completed"}`}>{i.flag === "LOW" ? "Low" : i.flag === "REORDER" ? "Reorder" : "OK"}</span></td>
                    <td>{String(i.batches)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="two-col">
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Recent stock receipts</h3></div></div>
          {dash.recent_receipts.length === 0 ? <p className="queue-description">Nothing received yet.</p> : (
            <ul className="plain-list">{dash.recent_receipts.map((r) => <li key={r.id}>{formatDate(r.received_at)} · {r.supplier ?? "Unknown supplier"} · {r.lines} line{r.lines === 1 ? "" : "s"}, {qty(r.quantity)} units{r.reference ? ` · ${r.reference}` : ""}</li>)}</ul>
          )}
        </section>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Recent administrations</h3></div></div>
          {dash.recent_administrations.length === 0 ? <p className="queue-description">No medicine administered yet.</p> : (
            <ul className="plain-list">{dash.recent_administrations.map((a) => <li key={a.id}>{formatDate(a.administered_at)} · {a.patient} · {a.medicine} · {qty(a.quantity)} {a.unit}</li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}

export default function MedicineStock() {
  const dash = useApi<Dashboard>("/drugbook/dashboard");
  const stock = useApi<Report>("/drugbook/reports/stock");
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Medicine Stock</h1><p>Stock is calculated from the Drugbook ledger, batch by batch.</p></div></div>
      {(dash.error || stock.error) && <div className="form-message" role="alert">{dash.error ?? stock.error}</div>}
      {(!dash.data || !stock.data) && !dash.error && !stock.error && <p className="field-hint" role="status">Loading stock…</p>}
      {dash.data && stock.data && <StockOverview dash={dash.data} stock={stock.data} />}
    </>
  );
}
