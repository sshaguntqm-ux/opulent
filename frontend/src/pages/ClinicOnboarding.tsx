import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, Building2, Globe, Hash, Mail, MapPin, Phone, Save, Send, Upload, UserRound, Users,
} from "lucide-react";
import { downloadFile, errorMessage, request, saveBlob } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import {
  countRule, countryCodeRule, emailRule, maxLengthRule, optionalRule, phoneRule, requiredRule, textRule, urlRule, yearRule,
} from "../auth/validation";
import ClinicDocumentTable from "../clinic/ClinicDocumentTable";
import DocumentPreview from "../clinic/DocumentPreview";
import { FACILITY_TYPES, fileProblem, formatDate } from "../clinic/format";
import HistoryList from "../clinic/HistoryList";
import StatusBadge from "../clinic/StatusBadge";
import type { ClinicDocument, ClinicProfile, OnboardingView } from "../clinic/types";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import FormTextArea from "../components/FormTextArea";
import { useToast } from "../components/toast-context";
import { useNav } from "../nav/nav-context";

type Values = Record<keyof ClinicProfile, string>;

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

const toValues = (p: ClinicProfile): Values => ({
  name: str(p.name), facility_type: str(p.facility_type), registration_number: str(p.registration_number),
  license_number: str(p.license_number), established_year: str(p.established_year), email: str(p.email), phone: str(p.phone),
  website: str(p.website), address_line1: str(p.address_line1), address_line2: str(p.address_line2),
  country_code: str(p.country_code), state_region: str(p.state_region), city: str(p.city), district: str(p.district),
  postal_code: str(p.postal_code), owner_name: str(p.owner_name), owner_designation: str(p.owner_designation),
  owner_email: str(p.owner_email), owner_phone: str(p.owner_phone), doctor_count: str(p.doctor_count),
  nurse_count: str(p.nurse_count), bed_count: str(p.bed_count), departments: (p.departments ?? []).join(", "),
  description: str(p.description),
});

// Same rules as the backend DTO: these are mandatory for submission, the rest are optional.
const RULES = {
  name: textRule(200), facility_type: requiredRule, registration_number: textRule(100),
  license_number: maxLengthRule(100), established_year: optionalRule(yearRule), email: emailRule, phone: phoneRule,
  website: optionalRule(urlRule),
  address_line1: textRule(200), address_line2: maxLengthRule(200), country_code: countryCodeRule,
  state_region: textRule(100), city: textRule(100), district: maxLengthRule(100), postal_code: textRule(30),
  owner_name: textRule(200), owner_designation: textRule(150), owner_email: emailRule, owner_phone: phoneRule,
  doctor_count: optionalRule(countRule), nurse_count: optionalRule(countRule), bed_count: optionalRule(countRule),
  departments: maxLengthRule(1500), description: maxLengthRule(2000),
};

const NUMBER_KEYS = ["established_year", "doctor_count", "nurse_count", "bed_count"] as const;
// text fields that may be cleared (sent as ""); format-validated fields are only sent when filled
const CLEARABLE = ["license_number", "address_line2", "district", "description"] as const;

function toPayload(v: Values): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(v)) {
    const t = raw.trim();
    if (key === "departments") out.departments = t ? t.split(",").map((d) => d.trim()).filter(Boolean) : [];
    else if ((NUMBER_KEYS as readonly string[]).includes(key)) {
      if (t) out[key] = Number(t);
    } else if (t || (CLEARABLE as readonly string[]).includes(key)) out[key] = t;
  }
  return out;
}

const IDENTITY_MAP = Object.fromEntries(Object.keys(RULES).map((k) => [k, k])) as Record<string, keyof ClinicProfile>;

function OnboardingForm({ initial }: { initial: OnboardingView }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const { reload: reloadNav } = useNav();
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(toValues(initial.profile), RULES);

  const [view, setView] = useState<OnboardingView>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<string | null>(null);
  const [preview, setPreview] = useState<ClinicDocument | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const editable = view.can_edit;
  const docPath = (d: ClinicDocument) => `/clinic-onboarding/documents/${d.id}/download`;
  const field = (key: keyof ClinicProfile) => ({
    value: values[key],
    onChange: (v: string) => setField(key, v),
    onBlur: () => blurField(key),
    error: errors[key],
    disabled: !editable,
  });

  /** Validates only what has been filled in (so a half-finished DRAFT can always be saved). */
  const draftFormatErrors = () => {
    const found: Partial<Record<keyof ClinicProfile, string>> = {};
    for (const key of Object.keys(RULES) as (keyof ClinicProfile)[]) {
      if (!values[key].trim()) continue;
      const m = RULES[key](values[key], values);
      if (m) found[key] = m;
    }
    return found;
  };

  const persist = async (): Promise<OnboardingView | null> => {
    try {
      const { data } = await request<OnboardingView>("/clinic-onboarding", { method: "PUT", body: toPayload(values) });
      setView(data);
      return data;
    } catch (err) {
      const fe = serverFieldErrors(err, IDENTITY_MAP);
      if (Object.keys(fe).length) applyServerErrors(fe);
      setMessage(Object.keys(fe).length ? "Please fix the highlighted fields." : errorMessage(err));
      return null;
    }
  };

  const saveDraft = async () => {
    if (busy) return;
    setMessage("");
    const problems = draftFormatErrors();
    if (Object.keys(problems).length) {
      applyServerErrors(problems);
      setMessage("Please fix the highlighted fields before saving.");
      return;
    }
    setBusy(true);
    if (await persist()) toast.success("Draft saved. You can continue later.");
    setBusy(false);
  };

  const submit = async () => {
    if (busy) return;
    setMessage("");
    const formOk = validateAll();
    // documents are checked against the facility type chosen in the form
    const required = view.document_types.filter((d) => d.required || (d.type === "facility_registration" && ["hospital", "nursing_home", "diagnostic_centre"].includes(values.facility_type)));
    const have = new Set(view.documents.map((d) => d.document_type));
    const missing = required.filter((d) => !have.has(d.type));
    setDocErrors(Object.fromEntries(missing.map((d) => [d.type, "This document is required."])));
    if (!formOk || missing.length) {
      setMessage(
        !formOk && missing.length ? "Please complete the highlighted fields and upload the required documents." : !formOk ? "Please complete the highlighted fields." : "Please upload all required documents.",
      );
      return;
    }
    setBusy(true);
    try {
      if (!(await persist())) return;
      const { message: done } = await request<unknown>("/clinic-onboarding/submit", { method: "POST" });
      toast.success(done || "Your clinic registration has been submitted.");
      await refreshUser();
      await reloadNav();
      navigate("/admin/clinic-status", { replace: true });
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
    const input = fileInputs.current[type];
    if (problem) {
      if (input) input.value = "";
      return;
    }
    setUploading(type);
    try {
      const form = new FormData();
      form.append("document_type", type);
      form.append("file", file);
      const { data } = await request<OnboardingView>("/clinic-onboarding/documents", { method: "POST", form });
      setView(data);
      toast.success("Document uploaded.");
    } catch (err) {
      setDocErrors((e) => ({ ...e, [type]: errorMessage(err) }));
    } finally {
      setUploading(null);
      if (input) input.value = "";
    }
  };

  const remove = async (doc: ClinicDocument) => {
    if (!window.confirm(`Remove "${doc.original_name}"?`)) return;
    try {
      const { data } = await request<OnboardingView>(`/clinic-onboarding/documents/${doc.id}`, { method: "DELETE" });
      setView(data);
      toast.success("Document removed.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const status = view.approval_status;
  const statusNotice =
    status === "pending_approval"
      ? "Your application is under review. The submitted information is read-only until the Super Admin has decided."
      : status === "approved"
        ? "Your clinic is approved. The approved profile is read-only."
        : null;

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>Clinic Registration</h1>
          <p>Complete your clinic profile and upload the required documents. You can save a draft and continue later.</p>
        </div>
        <StatusBadge status={status} />
      </div>

      {(status === "rejected" || status === "suspended") && (
        <div className="alert-panel alert-danger" role="alert">
          <AlertTriangle size={28} />
          <div>
            <strong>{status === "rejected" ? "Your registration was rejected" : "Your clinic account is suspended"}</strong>
            <p className="reason-text">{view.status_reason}</p>
            <p className="field-hint">
              {status === "rejected"
                ? "Correct the points above, replace documents if needed, then resubmit for approval."
                : "You can update your information and documents. This does not reactivate the clinic: only the Super Admin can lift the suspension."}
            </p>
          </div>
        </div>
      )}
      {statusNotice && <div className="form-message form-message-success" role="status">{statusNotice}</div>}

      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>A. Organization Details</h3></div></div>
          <div className="form-grid">
            <FormField id="name" label="Organization / Clinic name" icon={Building2} autoComplete="organization" {...field("name")} />
            <FormSelect id="facility_type" label="Organization type" options={FACILITY_TYPES} {...field("facility_type")} />
            <FormField id="registration_number" label="Registration number" icon={Hash} {...field("registration_number")} />
            <FormField id="license_number" label="Clinic licence number (if applicable)" icon={Hash} {...field("license_number")} />
            <FormField id="established_year" label="Year of establishment (optional)" icon={Hash} placeholder="e.g. 2015" {...field("established_year")} />
            <FormField id="email" label="Organization email" icon={Mail} type="email" {...field("email")} />
            <FormField id="phone" label="Official contact number" icon={Phone} type="tel" {...field("phone")} />
            <FormField id="website" label="Website (optional)" icon={Globe} placeholder="https://" {...field("website")} />
          </div>
        </section>

        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>B. Clinic Address</h3></div></div>
          <div className="form-grid">
            <FormField id="address_line1" label="Address line 1" icon={MapPin} {...field("address_line1")} />
            <FormField id="address_line2" label="Address line 2 (optional)" icon={MapPin} {...field("address_line2")} />
            <FormField id="country_code" label="Country (2-letter code)" icon={Globe} placeholder="e.g. GB" {...field("country_code")} />
            <FormField id="state_region" label="State" icon={MapPin} {...field("state_region")} />
            <FormField id="city" label="City" icon={MapPin} {...field("city")} />
            <FormField id="district" label="District (optional)" icon={MapPin} {...field("district")} />
            <FormField id="postal_code" label="PIN / Postal code" icon={MapPin} {...field("postal_code")} />
          </div>
        </section>

        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>C. Authorized Person / Clinic Owner</h3>{(view.prefilled_fields?.length ?? 0) > 0 && <p>Prefilled from your registration. Review and complete anything that is missing.</p>}</div></div>
          <div className="form-grid">
            <FormField id="owner_name" label="Full name" icon={UserRound} {...field("owner_name")} />
            <FormField id="owner_designation" label="Designation" icon={UserRound} {...field("owner_designation")} />
            <FormField id="owner_email" label="Email address" icon={Mail} type="email" {...field("owner_email")} />
            <FormField id="owner_phone" label="Contact number" icon={Phone} type="tel" {...field("owner_phone")} />
          </div>
        </section>

        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>D. Clinic Information</h3><p>All optional</p></div></div>
          <div className="form-grid">
            <FormField id="doctor_count" label="Number of doctors" icon={Users} {...field("doctor_count")} />
            <FormField id="nurse_count" label="Number of nurses" icon={Users} {...field("nurse_count")} />
            <FormField id="bed_count" label="Number of beds" icon={Users} {...field("bed_count")} />
            <FormField id="departments" label="Departments (comma separated)" icon={Building2} placeholder="General, Paediatrics" {...field("departments")} />
          </div>
          <FormTextArea id="description" label="Clinic description" {...field("description")} />
        </section>

        <section className="dashboard-panel section-card">
          <div className="panel-heading">
            <div>
              <h3>E. Required Documents</h3>
              <p>PDF, JPG, JPEG or PNG, up to 10 MB each. The required list depends on the organization type you have saved.</p>
            </div>
          </div>
          <div className="doc-types">
            {view.document_types.map((t) => {
              const docs = view.documents.filter((d) => d.document_type === t.type);
              const hospitalLike = t.type === "facility_registration" && ["hospital", "nursing_home", "diagnostic_centre"].includes(values.facility_type);
              const required = t.required || hospitalLike;
              return (
                <div className="doc-type" key={t.type}>
                  <div className="doc-type-head">
                    <strong>{t.label}</strong>
                    <small className={`menu-tag${required ? " tag-required" : ""}`}>{required ? "Required" : "Optional"}</small>
                    {editable && (
                      <>
                        <button
                          type="button"
                          className="secondary-button doc-upload"
                          disabled={uploading === t.type}
                          onClick={() => fileInputs.current[t.type]?.click()}
                        >
                          <Upload size={15} /> {uploading === t.type ? "Uploading…" : docs.length && !t.multiple ? "Replace" : "Upload"}
                        </button>
                        <input
                          ref={(el) => { fileInputs.current[t.type] = el; }}
                          type="file"
                          hidden
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          aria-label={`Upload ${t.label}`}
                          onChange={(e) => void upload(t.type, e.target.files?.[0])}
                        />
                      </>
                    )}
                  </div>
                  {docErrors[t.type] && <span className="field-error" role="alert">{docErrors[t.type]}</span>}
                  {docs.length > 0 && (
                    <ClinicDocumentTable
                      documents={docs}
                      onView={setPreview}
                      onDownload={(d) => void downloadFile(docPath(d)).then(({ blob, filename }) => saveBlob(blob, filename))}
                      onRemove={editable ? (d) => void remove(d) : undefined}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {message && <div className="form-message" role="alert">{message}</div>}

        {editable && (
          <div className="menu-actions">
            <button type="button" className="secondary-button" onClick={() => void saveDraft()} disabled={busy}>
              <Save size={16} /> Save draft
            </button>
            <button type="submit" className="primary-button submit-wide" disabled={busy}>
              <Send size={16} /> {busy ? "Working…" : status === "rejected" ? "Resubmit for Approval" : status === "suspended" ? "Send Updates for Review" : "Submit for Approval"}
            </button>
          </div>
        )}
        {!editable && view.submitted_at && <p className="field-hint">Submitted on {formatDate(view.submitted_at)}.</p>}
      </form>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Application history</h3></div></div>
        <HistoryList items={view.history} />
      </section>

      {preview && <DocumentPreview path={docPath(preview)} title={preview.label} onClose={() => setPreview(null)} />}
    </>
  );
}

export { OnboardingForm };

export default function ClinicOnboarding() {
  const [view, setView] = useState<OnboardingView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<OnboardingView>("/clinic-onboarding");
        if (!cancelled) setView(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <div className="form-message" role="alert">{error}</div>;
  if (!view) return <p className="field-hint" role="status">Loading your application…</p>;
  return <OnboardingForm key={view.id} initial={view} />;
}

