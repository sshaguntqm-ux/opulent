import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail, Phone, UserRound } from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import { useFormValidation } from "../auth/useFormValidation";
import { optionalRule, phoneRule, textRule } from "../auth/validation";
import DocumentPreview from "../clinic/DocumentPreview";
import { formatDate, formatDay } from "../clinic/format";
import FormField from "../components/FormField";
import { useToast } from "../components/toast-context";
import { KV, KVSection } from "../prof/KV";
import ProfDecisionModal from "../prof/ProfDecisionModal";
import ProfDocs, { type DocRowData } from "../prof/ProfDocs";
import ProfHistory from "../prof/ProfHistory";
import ProfStatusBadge from "../prof/ProfStatusBadge";
import { ACTION_LABEL } from "../prof/actions";
import type { ProfDecision } from "../prof/actions";
import { accountLabel, docLabel } from "../prof/format";
import type { Profession, StaffDetail as Detail } from "../prof/types";

interface ViewProps {
  data: Detail;
  profession: Profession;
  busy?: boolean;
  onAction: (k: ProfDecision) => void;
  onEdit: () => void;
  onAccount: (kind: "activate" | "deactivate" | "resend") => void;
}

/** One Doctor / Nurse as their clinic Admin sees them. Presentational. */
export function StaffDetailView({ data: d, profession, busy, onAction, onEdit, onAccount }: ViewProps) {
  const [preview, setPreview] = useState<DocRowData | null>(null);
  const label = profession === "doctor" ? "Doctor" : "Nurse";
  const isDoctor = profession === "doctor";
  const p = d.professional;
  const path = (x: DocRowData) => `/admin/professionals/${d.profile_id}/documents/${x.id}/download`;
  const reviewable = (["approve", "reject"] as const).filter((k) => d.actions[k]);
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={`/admin/${profession}s`} className="back-link"><ArrowLeft size={15} /> Back to {label} List</Link>
          <h1>{d.personal.given_name} {d.personal.family_name}</h1>
          <p><ProfStatusBadge status={d.status} /> <span className="cell-sub inline">{d.clinic_name}</span></p>
        </div>
        <div className="page-actions">
          <button type="button" className="secondary-button" onClick={onEdit}>Edit details</button>
        </div>
      </div>

      {d.rejection_reason && <div className="alert-panel alert-danger" role="status"><div><strong>Rejection reason</strong><p className="reason-text">{d.rejection_reason}</p></div></div>}
      {d.suspension_reason && <div className="alert-panel alert-danger" role="status"><div><strong>Suspension reason</strong><p className="reason-text">{d.suspension_reason}</p><p className="cell-sub">Only the Super Admin can reactivate this account.</p></div></div>}

      <KVSection title="Personal Information">
        <KV label="Full name" value={`${d.personal.given_name} ${d.personal.family_name}`} />
        <KV label="Email address" value={d.personal.email} />
        <KV label="Mobile number" value={d.personal.phone} />
        <KV label="Date of birth" value={d.personal.date_of_birth ? formatDay(d.personal.date_of_birth) : null} />
        <KV label="Clinic" value={d.clinic_name} />
        <KV label="Account created" value={formatDate(d.created_at)} />
      </KVSection>

      <KVSection title="Status" hint="Account and verification are tracked separately">
        <KV label="Overall status" value={<ProfStatusBadge status={d.status} />} />
        <KV label="Account status" value={accountLabel(d.account_status)} />
        <KV label="Verification status" value={({ incomplete: "Not submitted", pending_verification: "Pending verification", verified: "Verified", rejected: "Rejected" })[d.verification_status]} />
        <KV label="Profile submitted" value={formatDate(d.submitted_at)} />
        <KV label="Last login" value={formatDate(d.last_login_at)} />
      </KVSection>

      <KVSection title="Professional Information" hint={`Entered by the ${label.toLowerCase()}`}>
        {p ? (
          <>
            <KV label={isDoctor ? "Medical degree" : "Nursing qualification"} value={p.qualification} />
            {isDoctor && <KV label="Specialization" value={p.specialization} />}
            <KV label="Registration number" value={p.registration_number} />
            <KV label="Registration council / authority" value={p.registration_body} />
            <KV label="Registration country" value={p.registration_country} />
            <KV label="Year of registration" value={p.registration_year} />
            <KV label="Years of experience" value={p.years_of_experience} />
            <KV label="Designation" value={p.designation} />
            <KV label="Previous employment" value={p.previous_employment} wide />
          </>
        ) : (
          <div className="kv-item kv-wide"><dd className="queue-description">The professional profile has not been started yet.</dd></div>
        )}
      </KVSection>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Uploaded Documents</h3></div></div>
        <ProfDocs
          documents={d.documents as DocRowData[]}
          onView={setPreview}
          onDownload={(x) => void downloadFile(path(x)).then(({ blob, filename }) => saveBlob(blob, filename))}
        />
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Actions</h3><p>You can verify {label.toLowerCase()}s of your own clinic. Suspension is handled by the Super Admin.</p></div></div>
        <div className="menu-actions">
          {reviewable.map((k) => (
            <button key={k} type="button" className={k === "approve" ? "primary-button decision-button" : "secondary-button danger"} disabled={busy} onClick={() => onAction(k)}>{ACTION_LABEL[k]}</button>
          ))}
          {d.can_resend_invitation && <button type="button" className="secondary-button" disabled={busy} onClick={() => onAccount("resend")}>Resend invitation</button>}
          {d.can_activate && <button type="button" className="secondary-button" disabled={busy} onClick={() => onAccount("activate")}>Activate account</button>}
          {d.can_deactivate && <button type="button" className="secondary-button danger" disabled={busy} onClick={() => onAccount("deactivate")}>Deactivate account</button>}
        </div>
        {reviewable.length === 0 && <p className="queue-description">No verification action is available{d.verification_status === "incomplete" ? " until the professional submits their profile" : " in this state"}.</p>}
      </section>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Verification history</h3><p>Every submission and decision, with who decided</p></div></div>
        <ProfHistory items={d.history} />
      </section>
      {preview && <DocumentPreview path={path(preview)} title={docLabel(preview.credential_type)} onClose={() => setPreview(null)} />}
    </>
  );
}

function EditCard({ detail, onCancel, onSaved }: { detail: Detail; onCancel: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { values, errors, setField, blurField, validateAll } = useFormValidation(
    { given_name: detail.personal.given_name, family_name: detail.personal.family_name, phone: detail.personal.phone ?? "" },
    { given_name: textRule(100), family_name: textRule(100), phone: optionalRule(phoneRule) },
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !validateAll()) return;
    setBusy(true);
    try {
      await request(`/clinic-staff/${detail.id}`, { method: "PATCH", body: { given_name: values.given_name.trim(), family_name: values.family_name.trim(), ...(values.phone.trim() ? { phone: values.phone.trim() } : {}) } });
      toast.success("Details saved.");
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
      setBusy(false);
    }
  };
  const f = (k: "given_name" | "family_name" | "phone") => ({ value: values[k], onChange: (v: string) => setField(k, v), onBlur: () => blurField(k), error: errors[k] });
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Edit personal details</h3><p>The email address and professional details cannot be changed here.</p></div></div>
        <div className="form-grid">
          <FormField id="given_name" label="First name" icon={UserRound} {...f("given_name")} />
          <FormField id="family_name" label="Last name" icon={UserRound} {...f("family_name")} />
          <FormField id="email" label="Email address" icon={Mail} value={detail.personal.email} onChange={() => undefined} disabled />
          <FormField id="phone" label="Mobile number" icon={Phone} type="tel" {...f("phone")} />
        </div>
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="menu-actions">
          <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </section>
    </form>
  );
}

function StaffDetailPage({ id, profession }: { id: string; profession: Profession }) {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ key: number; data?: Detail; error?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<ProfDecision | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<Detail>(`/clinic-staff/${id}`);
        if (!cancelled) setState({ key: version, data });
      } catch (err) {
        if (!cancelled) setState({ key: version, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [id, version]);

  const reload = () => setVersion((n) => n + 1);
  const account = async (kind: "activate" | "deactivate" | "resend") => {
    if (kind === "deactivate" && !window.confirm("Deactivate this account? They will be signed out immediately.")) return;
    setBusy(true);
    try {
      await request(kind === "resend" ? `/auth/invitations/${id}/resend` : `/clinic-staff/${id}/${kind}`, { method: "POST" });
      toast.success(kind === "resend" ? "Invitation resent." : kind === "activate" ? "Account activated." : "Account deactivated.");
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const back = `/admin/${profession}s`;
  if (state?.error) return <div className="form-message" role="alert">{state.error} <Link to={back}>Back to the list</Link></div>;
  if (!state?.data) return <p className="field-hint" role="status">Loading details…</p>;
  const data = state.data;
  return (
    <>
      {editing ? (
        <>
          <div className="dashboard-welcome"><div><h1>{data.personal.given_name} {data.personal.family_name}</h1></div></div>
          <EditCard detail={data} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
        </>
      ) : (
        <StaffDetailView data={data} profession={profession} busy={busy} onAction={setAction} onEdit={() => setEditing(true)} onAccount={(k) => void account(k)} />
      )}
      {action && data.profile_id && (
        <ProfDecisionModal scope="admin" kind={action} profileId={data.profile_id} name={`${data.personal.given_name} ${data.personal.family_name}`} onClose={() => setAction(null)} onDone={() => { setAction(null); reload(); }} />
      )}
    </>
  );
}

export default StaffDetailPage;
