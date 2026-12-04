import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDate } from "../clinic/format";
import { useToast } from "../components/toast-context";
import { CONSENT_LABEL, CONSENT_RECORD_LABEL } from "../patients/format";
import type { ConsentFormView, MyConsents } from "../patients/screeningTypes";
import StatusPill from "../patients/StatusPill";

/** One consent form: the full text, then a deliberate signature. Viewing never records acceptance. Presentational shell. */
export function ConsentCard({ form, fullName, onResponded }: { form: ConsentFormView; fullName: string; onResponded: (d: MyConsents) => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const answered = form.status === "accepted";

  const respond = async (decision: "accept" | "decline") => {
    if (decision === "accept" && !confirmed) { setError("Please confirm that you have read the consent form."); return; }
    if (!name.trim()) { setError("Type your full name to sign."); return; }
    setBusy(true);
    setError("");
    try {
      const { data } = await request<MyConsents>(`/consents/me/${form.document_id}/respond`, { method: "POST", body: { decision, signed_by_name: name.trim(), confirmed: decision === "accept" ? confirmed : true } });
      toast.success(decision === "accept" ? "Consent recorded." : "Your choice was recorded.");
      onResponded(data);
      setName("");
      setConfirmed(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="dashboard-panel section-card">
      <div className="panel-heading">
        <div><h3>{form.title}</h3><p>Version {form.version} · published {formatDate(form.published_at)}</p></div>
        <StatusPill value={form.status} labels={CONSENT_LABEL} />
      </div>
      {form.status === "reconsent_required" && (
        <div className="alert-panel" role="status"><AlertTriangle size={20} /><div><strong>This form has changed</strong><p className="cell-sub">You accepted version {form.previously_accepted_version}. Please read version {form.version} and accept it again. Your earlier acceptance stays on record.</p></div></div>
      )}
      <div className="consent-body" tabIndex={0} aria-label={`${form.title} full text`}>{form.body}</div>
      {answered ? (
        <div className="alert-panel alert-success" role="status"><CheckCircle2 size={20} /><div><strong>You accepted version {form.version}</strong></div></div>
      ) : (
        <>
          <div className="form-group">
            <label htmlFor={`sig_${form.document_id}`}>Type your full name to sign ({fullName})</label>
            <input id={`sig_${form.document_id}`} className="standalone-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </div>
          <label className="check-row"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I have read and understood this consent form and I agree to its terms.</label>
          {error && <div className="form-message" role="alert">{error}</div>}
          <div className="menu-actions">
            <button type="button" className="primary-button" disabled={busy} onClick={() => void respond("accept")}>{busy ? "Working…" : "Accept and sign"}</button>
            <button type="button" className="secondary-button danger" disabled={busy} onClick={() => void respond("decline")}>Decline</button>
          </div>
        </>
      )}
    </section>
  );
}

export function ConsentView({ initial, fullName }: { initial: MyConsents; fullName: string }) {
  const [data, setData] = useState(initial);
  return (
    <>
      <div className="dashboard-welcome">
        <div><h1>Consent Forms</h1><p>Please read each form carefully. Treatment can only go ahead once the required consent is accepted. <StatusPill value={data.overall_status} labels={CONSENT_LABEL} /></p></div>
      </div>
      {data.forms.length === 0 && <p className="queue-description">There are no consent forms for you to complete.</p>}
      {data.forms.map((f) => <ConsentCard key={f.document_id} form={f} fullName={fullName} onResponded={setData} />)}
      {data.history.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>My consent history</h3><p>Every acceptance is kept with the exact version you accepted</p></div></div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Form</th><th>Version</th><th>Choice</th><th>Recorded</th><th>Signed as</th></tr></thead>
              <tbody>{data.history.map((h) => <tr key={h.id}><td>{h.title}</td><td>v{h.version}</td><td>{CONSENT_RECORD_LABEL[h.status] ?? h.status}</td><td>{formatDate(h.recorded_at)}</td><td>{h.signed_by_name ?? "—"}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

export default function ConsentForms() {
  const [state, setState] = useState<{ data?: MyConsents; name?: string; error?: string }>({});
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [c, p] = await Promise.all([request<MyConsents>("/consents/me"), request<{ patient: { given_name: string; family_name: string } }>("/patient-profile/me")]);
        if (!cancelled) setState({ data: c.data, name: `${p.data.patient.given_name} ${p.data.patient.family_name}` });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, []);
  if (state.error) return <div className="form-message" role="alert">{state.error}</div>;
  if (!state.data) return <p className="field-hint" role="status">Loading consent forms…</p>;
  return <ConsentView initial={state.data} fullName={state.name ?? ""} />;
}
