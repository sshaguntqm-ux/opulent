import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../clinic/format";
import Pager from "../components/Pager";
import { qty } from "../drugbook/format";
import type { AdministrationRow, Paged } from "../drugbook/types";
import { qs, useApi } from "../hooks/useApi";

type Role = "nurse" | "doctor";

export function AdministrationTable({ items, role }: { items: AdministrationRow[]; role: Role }) {
  const base = role === "nurse" ? "/nurse/administration" : "/doctor/treatments";
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Date and time</th><th>Patient</th><th>Medicine</th><th>Batch</th><th>Quantity</th><th>Remaining</th><th>{role === "nurse" ? "Approving Doctor" : "Nurse"}</th><th>Treatment</th><th>Notes</th></tr></thead>
        <tbody>
          {items.map((a) => (
            <tr key={a.id} className={a.reversed ? "row-muted" : undefined}>
              <td>{formatDate(a.administered_at)}</td><td>{a.patient}</td><td>{a.medicine}</td><td className="mono">{a.batch_number}</td>
              <td>{qty(a.quantity)} {a.unit}{a.reversed && <small className="menu-tag">Corrected</small>}</td><td>{qty(a.remaining)} {a.unit}</td>
              <td>{role === "nurse" ? a.doctor : a.nurse}</td><td><Link to={`${base}/${a.treatment_id}`}>{a.treatment ?? "Open"}</Link></td><td>{a.reaction ? `Reaction: ${a.reaction}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function History({ role, title, text }: { role: Role; title: string; text: string }) {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi<Paged<AdministrationRow>>(`/treatments/administrations${qs({ page, limit: 15 })}`);
  return (
    <>
      <div className="dashboard-welcome"><div><h1>{title}</h1><p>{text}</p></div></div>
      <section className="dashboard-panel">
        {error && <div className="form-message" role="alert">{error}</div>}
        {!data && !error && <p className="field-hint" role="status">Loading…</p>}
        {data && (data.items.length === 0 ? <p className="queue-description">No administrations recorded yet.</p> : (
          <>
            <AdministrationTable items={data.items} role={role} />
            <Pager page={page} total={data.total} limit={data.limit} noun="administration" loading={loading} onPage={setPage} />
          </>
        ))}
      </section>
    </>
  );
}

export const AdministrationHistory = () => <History role="nurse" title="Administration History" text="Medicine you have administered. A correction never removes the original record." />;
export const PatientMedicineHistory = () => <History role="doctor" title="Patient Medicine History" text="Medicine administered under treatments you approved." />;
