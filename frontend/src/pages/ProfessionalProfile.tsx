import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Award, Briefcase, CalendarDays, CheckCircle2, Clock, Download, Eye, FileText, Globe, Hash, Landmark, Phone, Save, Send, ShieldAlert, Upload } from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { countRule, countryCodeRule, maxLengthRule, optionalRule, phoneRule, textRule } from "../auth/validation";
import DocumentPreview from "../clinic/DocumentPreview";
import { fileProblem, formatDate, formatSize } from "../clinic/format";
import FormField from "../components/FormField";
import FormTextArea from "../components/FormTextArea";
import { useToast } from "../components/toast-context";
import { useNav } from "../nav/nav-context";
import { DOC_TYPE_LABEL, docLabel } from "../prof/format";
import { KV } from "../prof/KV";
import ProfHistory from "../prof/ProfHistory";
import ProfStatusBadge from "../prof/ProfStatusBadge";
import type { OwnDocument, OwnProfile } from "../prof/types";

type Keys = "qualification" | "specialty" | "registration_number" | "registration_body" | "registration_country" | "registration_year" | "years_of_experience" | "designation" | "previous_employment" | "bio" | "phone" | "date_of_birth";
type Values = Record<Keys, string>;

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

const dobRule = (v: string): string | null => (v && new Date(v) > new Date() ? "Date of birth cannot be in the future." : null);
const yearRegRule = (v: string): string | null => {
  if (!v.trim()) return "This field is required.";
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1950 || n > new Date().getFullYear()) return `Enter a year between 1950 and ${new Date().getFullYear()}.`;
  return null;
};

const DOCS: { type: string; multiple: boolean }[] = [
  { type: "qualification", multiple: false },
  { type: "registration_licence", multiple: false },
  { type: "additional_certificate", multiple: true },
  { type: "other", multiple: true },
];

const toValues = (p: OwnProfile): Values => ({
  qualification: str(p.profile.qualification), specialty: str(p.profile.specialty), registration_number: str(p.profile.registration_number),
  registration_body: str(p.profile.registration_body), registration_country: str(p.profile.registration_country),
  registration_year: str(p.profile.registration_year), years_of_experience: str(p.profile.years_of_experience),
  designation: str(p.profile.designation), previous_employment: str(p.profile.previous_employment), bio: str(p.profile.bio),
  phone: str(p.personal.phone), date_of_birth: str(p.personal.date_of_birth).slice(0, 10),
});

function PROFILE_RULES(isDoctor: boolean) {
  return {
    qualification: textRule(200),
    specialty: isDoctor ? textRule(150) : optionalRule(maxLengthRule(150)),
    registration_number: textRule(100),
    registration_body: textRule(200),
    registration_country: countryCodeRule,
    registration_year: yearRegRule,
    years_of_experience: (v: string) => (v.trim() === "" ? "This field is required." : countRule(v, {})),
    designation: textRule(150),
    previous_employment: optionalRule(maxLengthRule(300)),
    bio: optionalRule(maxLengthRule(2000)),
    phone: optionalRule(phoneRule),
    date_of_birth: optionalRule(dobRule),
  };
}

const NUMERIC: Keys[] = ["registration_year", "years_of_experience"];

function payload(v: Values): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, raw] of Object.entries(v)) {
    const t = raw.trim();
    if (!t) continue;
    out[k] = NUMERIC.includes(k as Keys) ? Number(t) : k === "registration_country" ? t.toUpperCase() : t;
  }
  return out;
}


interface StatusProps { data: OwnProfile }

/** The state banner: what the professional can and cannot do right now, and why. Presentational. */
export function ProfileStatusBanner({ data }: StatusProps) {
  const s = data.display_status;
  const clinicBlocked = data.clinic && data.clinic.approval_status !== "approved";
  return (
    <>
      <section className="dashboard-panel profile-summary">
        <div className="avatar" aria-hidden="true">{data.personal.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</div>
        <div className="profile-summary-main">
          <h2>{data.personal.name}</h2>
          <div className="cell-sub inline">{data.personal.email}</div>
          <div className="summary-chips">
            <ProfStatusBadge status={s} />
            <span className="chip">{data.profession === "doctor" ? "Doctor" : "Nurse"}</span>
            <span className="chip">{data.clinic?.name ?? "No clinic"}{clinicBlocked && ` · ${data.clinic!.approval_status.replace("_", " ")}`}</span>
            {data.submitted_at && <span className="chip">Submitted {formatDate(data.submitted_at)}</span>}
          </div>
        </div>
      </section>

      {s === "suspended" && (
        <div className="alert-panel alert-danger" role="status">
          <ShieldAlert size={22} />
          <div>
            <strong>Your professional account has been suspended</strong>
            {data.suspension_reason && <p className="reason-text">{data.suspension_reason}</p>}
            <p className="cell-sub">Your access to clinical features is restricted. Editing your profile does not lift the suspension: only the Super Admin can reactivate your account.</p>
          </div>
        </div>
      )}
      {s === "rejected" && (
        <div className="alert-panel alert-danger" role="status">
          <AlertTriangle size={22} />
          <div>
            <strong>Your profile was rejected</strong>
            {data.rejection_reason && <p className="reason-text">{data.rejection_reason}</p>}
            <p className="cell-sub">Please correct your professional details and documents below, then submit your profile again.</p>
          </div>
        </div>
      )}
      {s === "pending_verification" && (
        <div className="alert-panel" role="status">
          <Clock size={22} />
          <div>
            <strong>Your profile is awaiting verification</strong>
            <p className="cell-sub">The Super Admin is reviewing your submission. You will receive an email when the review is complete. Clinical features unlock after verification.</p>
          </div>
        </div>
      )}
      {s === "verified" && data.can_access_clinical && (
        <div className="alert-panel alert-success" role="status">
          <CheckCircle2 size={22} />
          <div>
            <strong>Your profile is verified</strong>
            <p className="cell-sub">You have access to the features permitted for your role. <Link to="/dashboard">Open your dashboard</Link></p>
          </div>
        </div>
      )}
      {s === "verified" && !data.can_access_clinical && (
        <div className="alert-panel" role="status">
          <Clock size={22} />
          <div>
            <strong>Your profile is verified, but your clinic is not approved</strong>
            <p className="cell-sub">Clinical access requires both a verified profile and an approved clinic. Your clinic is currently <strong>{(data.clinic?.approval_status ?? "unknown").replace("_", " ")}</strong>.</p>
          </div>
        </div>
      )}
    </>
  );
}

export function ProfileForm({ initial, reloadFromServer }: { initial: OwnProfile; reloadFromServer: (p: OwnProfile) => void }) {
  const toast = useToast();
  const { refreshUser } = useAuth();
  const { reload: reloadNav } = useNav();
  const isDoctor = initial.profession === "doctor";
  const rules = PROFILE_RULES(isDoctor);
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(toValues(initial), rules);
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<string | null>(null);
  const [preview, setPreview] = useState<OwnDocument | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const editable = data.can_edit;
  const label = isDoctor ? "Doctor" : "Nurse";

  const f = (k: Keys) => ({ value: values[k], onChange: (v: string) => setField(k, v), onBlur: () => blurField(k), error: errors[k], disabled: !editable });
  const docPath = (d: OwnDocument) => `/professional-profile/me/documents/${d.id}/download`;

  /** Drafts only check the fields that were filled in, so a half-finished profile can always be saved. */
  const filledFormatErrors = () => {
    const found: Partial<Record<Keys, string>> = {};
    for (const k of Object.keys(rules) as Keys[]) {
      if (!values[k].trim()) continue;
      const m = (rules[k] as (v: string, all: Values) => string | null)(values[k], values);
      if (m) found[k] = m;
    }
    return found;
  };

  const persist = async (): Promise<OwnProfile | null> => {
    try {
      const { data: next } = await request<OwnProfile>("/professional-profile/me", { method: "PUT", body: payload(values) });
      setData(next);
      return next;
    } catch (err) {
      const fe = serverFieldErrors(err, Object.fromEntries(Object.keys(rules).map((k) => [k, k])) as Record<string, Keys>);
      if (Object.keys(fe).length) applyServerErrors(fe);
      setMessage(Object.keys(fe).length ? "Please fix the highlighted fields." : errorMessage(err));
      return null;
    }
  };

  const saveDraft = async () => {
    if (busy) return;
    const bad = filledFormatErrors();
    if (Object.keys(bad).length) { applyServerErrors(bad); setMessage("Please fix the highlighted fields."); return; }
    setBusy(true); setMessage("");
    if (await persist()) toast.success("Draft saved.");
    setBusy(false);
  };

  const submit = async () => {
    if (busy) return;
    setMessage("");
    const formOk = validateAll();
    const missingDocs = data.required.documents.filter((t) => !data.documents.some((d) => d.credential_type === t && d.has_file));
    setDocErrors(Object.fromEntries(missingDocs.map((t) => [t, "This document is required."])));
    if (!formOk || missingDocs.length) {
      setMessage(!formOk && missingDocs.length ? "Please complete the highlighted fields and upload the required documents." : !formOk ? "Please complete the highlighted fields." : "Please upload all required documents.");
      return;
    }
    setBusy(true);
    try {
      if (!(await persist())) return;
      const { data: next } = await request<OwnProfile>("/professional-profile/me/submit", { method: "POST" });
      setData(next);
      reloadFromServer(next);
      toast.success("Your profile was submitted for verification.");
      await refreshUser();
      await reloadNav();
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const upload = async (type: string, file: File | undefined) => {
    if (!file) return;
    const problem = fileProblem(file);
    setDocErrors((e) => ({ ...e, [type]: problem ?? "" }));
    const input = inputs.current[type];
    if (problem) { if (input) input.value = ""; return; }
    setUploading(type);
    try {
      const form = new FormData();
      form.append("credential_type", type);
      form.append("file", file);
      const { data: next } = await request<OwnProfile>("/professional-profile/me/documents", { method: "POST", form });
      setData(next);
      toast.success("Document uploaded.");
    } catch (err) {
      setDocErrors((e) => ({ ...e, [type]: errorMessage(err) }));
    } finally {
      setUploading(null);
      if (input) input.value = "";
    }
  };

  return (
    <>
      <ProfileStatusBanner data={data} />

      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>A. Personal Information</h3><p>Entered by your clinic Admin. Name and email can only be changed by them.</p></div></div>
          <dl className="kv-grid kv-readonly">
            <KV label="Full name" value={data.personal.name} />
            <KV label="Email address" value={data.personal.email} />
          </dl>
          <div className="form-grid">
            <FormField id="phone" label="Mobile number" icon={Phone} type="tel" {...f("phone")} />
            <FormField id="date_of_birth" label="Date of birth" icon={CalendarDays} type="date" {...f("date_of_birth")} />
          </div>
        </section>

        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>B. Professional Information</h3></div></div>
          <div className="form-grid">
            <FormField id="qualification" label={isDoctor ? "Medical degree" : "Nursing qualification"} icon={Award} {...f("qualification")} />
            {isDoctor && <FormField id="specialty" label="Specialization" icon={Briefcase} {...f("specialty")} />}
            <FormField id="registration_number" label={isDoctor ? "Medical registration number" : "Nursing registration number"} icon={Hash} {...f("registration_number")} />
            <FormField id="registration_body" label="Registration council / authority" icon={Landmark} {...f("registration_body")} />
            <FormField id="registration_country" label="Registration country (2-letter code, e.g. IN)" icon={Globe} {...f("registration_country")} />
            <FormField id="registration_year" label="Year of registration" icon={CalendarDays} type="number" {...f("registration_year")} />
            <FormField id="years_of_experience" label="Years of experience" icon={Briefcase} type="number" {...f("years_of_experience")} />
            <FormField id="designation" label="Designation / current role" icon={Briefcase} {...f("designation")} />
            <FormField id="previous_employment" label="Previous employment (optional)" icon={Briefcase} {...f("previous_employment")} />
          </div>
          {isDoctor && <FormTextArea id="bio" label="Professional bio (optional)" rows={4} {...f("bio")} />}
        </section>

        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>C. Professional Documents</h3><p>Accepted: PDF, JPG or PNG, up to 10 MB each. The qualification and registration certificates are required.</p></div></div>
          <div className="doc-list">
            {DOCS.map((t) => {
              const docs = data.documents.filter((d) => d.credential_type === t.type && d.has_file);
              const required = data.required.documents.includes(t.type);
              return (
                <div className={`doc-row${docErrors[t.type] ? " invalid" : ""}`} key={t.type}>
                  <div className="doc-row-head">
                    <div>
                      <strong>{DOC_TYPE_LABEL[t.type]}</strong>
                      {required ? <small className="menu-tag">Required</small> : <small className="menu-tag muted">Optional</small>}
                    </div>
                    {editable && (
                      <>
                        <button type="button" className="secondary-button small" disabled={uploading === t.type} onClick={() => inputs.current[t.type]?.click()}>
                          <Upload size={14} /> {uploading === t.type ? "Uploading…" : docs.length && !t.multiple ? "Replace" : "Upload"}
                        </button>
                        <input
                          ref={(el) => { inputs.current[t.type] = el; }}
                          type="file"
                          hidden
                          accept=".pdf,.jpg,.jpeg,.png"
                          aria-label={`Upload ${DOC_TYPE_LABEL[t.type]}`}
                          onChange={(e) => void upload(t.type, e.target.files?.[0])}
                        />
                      </>
                    )}
                  </div>
                  {docs.length === 0 ? (
                    <p className="doc-empty">No file uploaded yet</p>
                  ) : (
                    <ul className="doc-files">
                      {docs.map((d) => (
                        <li key={d.id}>
                          <FileText size={18} />
                          <div className="doc-file-info">
                            <span className="file-name">{d.original_name ?? "Uploaded file"}</span>
                            <small className="cell-sub">
                              {[d.mime_type === "application/pdf" ? "PDF" : d.mime_type?.replace("image/", "").toUpperCase(), d.size_bytes ? formatSize(d.size_bytes) : null, d.uploaded_at ? `Uploaded ${formatDate(d.uploaded_at)}` : null].filter(Boolean).join(" · ")}
                            </small>
                          </div>
                          <button type="button" className="secondary-button small" onClick={() => setPreview(d)}><Eye size={14} /> View</button>
                          <button type="button" className="secondary-button small" onClick={() => void downloadFile(docPath(d)).then(({ blob, filename }) => saveBlob(blob, filename))}><Download size={14} /> Download</button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {docErrors[t.type] && <span className="field-error" role="alert">{docErrors[t.type]}</span>}
                </div>
              );
            })}
          </div>
        </section>

        {message && <div className="form-message" role="alert">{message}</div>}
        {editable && (
          <div className="menu-actions">
            <button type="button" className="secondary-button" disabled={busy} onClick={() => void saveDraft()}><Save size={16} /> Save draft</button>
            <button type="submit" className="primary-button" disabled={busy}><Send size={16} /> {busy ? "Working…" : "Submit Professional Profile for Verification"}</button>
          </div>
        )}
        {!editable && data.display_status !== "verified" && <p className="field-hint">{label} profile editing is locked while it is {data.display_status === "suspended" ? "suspended" : "under review"}.</p>}
      </form>

      {data.history.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>History</h3><p>Every submission and decision is kept</p></div></div>
          <ProfHistory items={data.history} />
        </section>
      )}
      {preview && <DocumentPreview path={docPath(preview)} title={docLabel(preview.credential_type)} onClose={() => setPreview(null)} />}
    </>
  );
}



export default function ProfessionalProfile() {
  const [state, setState] = useState<{ data?: OwnProfile; error?: string; version: number }>({ version: 0 });
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<OwnProfile>("/professional-profile/me");
        if (!cancelled) setState((s) => ({ ...s, data, error: undefined }));
      } catch (err) {
        if (!cancelled) setState((s) => ({ ...s, error: errorMessage(err) }));
      }
    })();
    return () => { cancelled = true; };
  }, [state.version]);

  const title = state.data?.profession === "nurse" ? "Nurse" : "Doctor";
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>My Professional Profile</h1>
          <p>Complete your {title.toLowerCase()} profile and submit it for verification by the Super Admin.</p>
        </div>
      </div>
      {state.error && <div className="form-message" role="alert">{state.error}</div>}
      {!state.data && !state.error && <p className="field-hint" role="status">Loading your profile…</p>}
      {state.data && <ProfileForm key={state.version} initial={state.data} reloadFromServer={() => undefined} />}
    </>
  );
}
