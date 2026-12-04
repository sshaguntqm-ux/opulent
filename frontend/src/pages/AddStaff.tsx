import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, Mail, Phone, UserRound } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { isConflict, serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { emailRule, optionalRule, phoneRule, textRule } from "../auth/validation";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import { useToast } from "../components/toast-context";
import type { Profession } from "../prof/types";

const dateRule = (v: string): string | null => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "Please enter a valid date.";
  if (d > new Date()) return "Date of birth cannot be in the future.";
  return null;
};

const RULES = {
  given_name: textRule(100),
  family_name: textRule(100),
  email: emailRule,
  phone: phoneRule,
  date_of_birth: optionalRule(dateRule),
};

const MAP = { given_name: "given_name", family_name: "family_name", email: "email", phone: "phone", date_of_birth: "date_of_birth" } as const;

interface Result {
  email: string;
  name: string;
  email_sent: boolean;
}

/** Admin creates a Doctor/Nurse with PERSONAL details only; they complete their own professional profile later. */
export function AddStaffForm({ profession, clinics }: { profession: Profession; clinics: { id: string; name: string }[] }) {
  const label = profession === "doctor" ? "Doctor" : "Nurse";
  const toast = useToast();
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(
    { given_name: "", family_name: "", email: "", phone: "", date_of_birth: "", clinic_id: clinics[0]?.id ?? "" },
    RULES,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState<Result | null>(null);

  const f = (key: keyof typeof RULES) => ({
    value: values[key],
    onChange: (v: string) => setField(key, v),
    onBlur: () => blurField(key),
    error: errors[key],
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !validateAll()) return;
    setBusy(true);
    setMessage("");
    try {
      const body: Record<string, unknown> = {
        role: profession,
        given_name: values.given_name.trim(),
        family_name: values.family_name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        clinic_id: values.clinic_id,
      };
      if (values.date_of_birth) body.date_of_birth = values.date_of_birth;
      const res = await request<{ invitation: { email_sent: boolean } }>("/auth/staff", { method: "POST", body });
      setDone({ email: values.email.trim().toLowerCase(), name: `${values.given_name.trim()} ${values.family_name.trim()}`, email_sent: res.data.invitation.email_sent });
      toast.success(`${label} account created.`);
    } catch (err) {
      const fe = serverFieldErrors(err, MAP);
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
          <h2>{label} account created</h2>
          <p>
            {done.email_sent
              ? <>A secure password setup link was emailed to <strong>{done.email}</strong>. {done.name} will set their password, then complete their own professional profile for Super Admin verification.</>
              : <>The account for <strong>{done.name}</strong> was created, but the invitation email could not be delivered. Open the {label} List and use “Resend invitation”.</>}
          </p>
          <div className="menu-actions">
            <button type="button" className="primary-button" onClick={() => { setDone(null); window.location.reload(); }}>Add another {label.toLowerCase()}</button>
            <Link to={`/admin/${profession}s`} className="secondary-button button-link">Go to {label} List</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>Add {label}</h1>
          <p>Enter personal details only. {label === "Doctor" ? "The doctor" : "The nurse"} receives an email to set a password and completes their own professional profile.</p>
        </div>
      </div>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Personal information</h3></div></div>
          <div className="form-grid">
            <FormField id="given_name" label="First name" icon={UserRound} {...f("given_name")} />
            <FormField id="family_name" label="Last name" icon={UserRound} {...f("family_name")} />
            <FormField id="email" label="Email address" icon={Mail} type="email" autoComplete="off" {...f("email")} />
            <FormField id="phone" label="Mobile number" icon={Phone} type="tel" {...f("phone")} />
            <FormField id="date_of_birth" label="Date of birth (optional)" icon={CalendarDays} type="date" {...f("date_of_birth")} />
            {clinics.length > 1 && (
              <FormSelect id="clinic_id" label="Clinic" value={values.clinic_id} onChange={(v) => setField("clinic_id", v)} options={clinics.map((c) => ({ value: c.id, label: c.name }))} />
            )}
          </div>
        </section>
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="menu-actions">
          <button type="submit" className="primary-button" disabled={busy}>{busy ? "Creating…" : `Create ${label} account`}</button>
        </div>
      </form>
    </>
  );
}

function AddStaff({ profession }: { profession: Profession }) {
  const { user } = useAuth();
  const clinics = (user?.roles ?? []).filter((r) => r.role === "admin").map((r) => ({ id: r.clinic_id, name: r.clinic_name }));
  return <AddStaffForm profession={profession} clinics={clinics} />;
}

export const AddDoctor = () => <AddStaff profession="doctor" />;
export const AddNurse = () => <AddStaff profession="nurse" />;
