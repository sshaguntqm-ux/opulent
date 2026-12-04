import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, Home, Mail, MapPin, Phone, UserRound } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { isConflict, serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { REQUIRED, emailRule, maxLengthRule, optionalRule, phoneRule, requiredRule, textRule } from "../auth/validation";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import { useToast } from "../components/toast-context";
import { GENDER_OPTIONS } from "../patients/format";

const dobRule = (v: string): string | null => {
  if (!v) return REQUIRED;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "Please enter a valid date.";
  if (d > new Date()) return "Date of birth cannot be in the future.";
  return null;
};

const RULES = {
  given_name: textRule(100), family_name: textRule(100), email: emailRule, phone: phoneRule, date_of_birth: dobRule,
  sex_at_birth: requiredRule, address_line1: textRule(200), city: textRule(100), state_region: optionalRule(maxLengthRule(100)), postal_code: optionalRule(maxLengthRule(30)),
  emergency_contact_name: textRule(200), emergency_contact_phone: phoneRule, emergency_contact_relationship: optionalRule(maxLengthRule(80)),
};
type Key = keyof typeof RULES;

const INITIAL = { given_name: "", family_name: "", email: "", phone: "", date_of_birth: "", sex_at_birth: "", address_line1: "", city: "", state_region: "", postal_code: "", emergency_contact_name: "", emergency_contact_phone: "", emergency_contact_relationship: "", clinic_id: "" };

/** Clinic Admin creates a patient. The patient sets their own password and completes their own medical intake. */
export function AddPatientForm({ clinics }: { clinics: { id: string; name: string }[] }) {
  const toast = useToast();
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation({ ...INITIAL, clinic_id: clinics[0]?.id ?? "" }, RULES);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState<{ name: string; email: string; sent: boolean } | null>(null);
  const f = (k: Key) => ({ value: values[k], onChange: (v: string) => setField(k, v), onBlur: () => blurField(k), error: errors[k] });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !validateAll()) return;
    setBusy(true);
    setMessage("");
    try {
      const body: Record<string, unknown> = { clinic_id: values.clinic_id };
      for (const k of Object.keys(RULES) as Key[]) if (values[k].trim()) body[k] = k === "email" ? values[k].trim().toLowerCase() : values[k].trim();
      const res = await request<{ invitation: { email_sent: boolean } }>("/auth/patients", { method: "POST", body });
      setDone({ name: `${values.given_name.trim()} ${values.family_name.trim()}`, email: values.email.trim().toLowerCase(), sent: res.data.invitation.email_sent });
      toast.success("Patient account created.");
    } catch (err) {
      const fe = serverFieldErrors(err, Object.fromEntries(Object.keys(RULES).map((k) => [k, k])) as Record<string, Key>);
      if (isConflict(err)) applyServerErrors({ email: err.message });
      else if (Object.keys(fe).length) applyServerErrors(fe);
      else setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <section className="dashboard-panel status-panel">
        <div className="success-panel">
          <CheckCircle2 size={52} />
          <h2>Patient account created</h2>
          <p>
            {done.sent
              ? <>A secure password setup link was emailed to <strong>{done.email}</strong>. {done.name} will set their own password and then complete their medical intake.</>
              : <>The account for <strong>{done.name}</strong> was created, but the invitation email could not be delivered. Open the patient and use “Resend invitation”.</>}
          </p>
          <div className="menu-actions">
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>Add another patient</button>
            <Link to="/admin/patients" className="secondary-button button-link">Go to Patient List</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>Add Patient</h1>
          <p>Enter basic details. The patient receives an email to set a password and completes their own medical information.</p>
        </div>
      </div>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Personal information</h3></div></div>
          <div className="form-grid">
            <FormField id="given_name" label="First name" icon={UserRound} {...f("given_name")} />
            <FormField id="family_name" label="Last name" icon={UserRound} {...f("family_name")} />
            <FormField id="email" label="Email address" icon={Mail} type="email" autoComplete="off" {...f("email")} />
            <FormField id="phone" label="Contact number" icon={Phone} type="tel" {...f("phone")} />
            <FormField id="date_of_birth" label="Date of birth" icon={CalendarDays} type="date" {...f("date_of_birth")} />
            <FormSelect id="sex_at_birth" label="Gender" value={values.sex_at_birth} options={GENDER_OPTIONS} onChange={(v) => setField("sex_at_birth", v)} onBlur={() => blurField("sex_at_birth")} error={errors.sex_at_birth} />
            {clinics.length > 1 && <FormSelect id="clinic_id" label="Clinic" value={values.clinic_id} onChange={(v) => setField("clinic_id", v)} options={clinics.map((c) => ({ value: c.id, label: c.name }))} />}
          </div>
        </section>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Address</h3></div></div>
          <div className="form-grid">
            <FormField id="address_line1" label="Street address" icon={Home} {...f("address_line1")} />
            <FormField id="city" label="City" icon={MapPin} {...f("city")} />
            <FormField id="state_region" label="State / region (optional)" icon={MapPin} {...f("state_region")} />
            <FormField id="postal_code" label="Postal code (optional)" icon={MapPin} {...f("postal_code")} />
          </div>
        </section>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Emergency contact</h3></div></div>
          <div className="form-grid">
            <FormField id="emergency_contact_name" label="Contact name" icon={UserRound} {...f("emergency_contact_name")} />
            <FormField id="emergency_contact_phone" label="Contact number" icon={Phone} type="tel" {...f("emergency_contact_phone")} />
            <FormField id="emergency_contact_relationship" label="Relationship (optional)" icon={UserRound} {...f("emergency_contact_relationship")} />
          </div>
        </section>
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="menu-actions">
          <button type="submit" className="primary-button" disabled={busy}>{busy ? "Creating…" : "Create patient account"}</button>
        </div>
      </form>
    </>
  );
}

export default function AddPatient() {
  const { user } = useAuth();
  const clinics = (user?.roles ?? []).filter((r) => r.role === "admin").map((r) => ({ id: r.clinic_id, name: r.clinic_name }));
  return <AddPatientForm clinics={clinics} />;
}
