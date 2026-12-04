import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, Home, MapPin, Phone, Plus, UserRound } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { REQUIRED, maxLengthRule, optionalRule, phoneRule, requiredRule, textRule } from "../auth/validation";
import { formatDay } from "../clinic/format";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import FormTextArea from "../components/FormTextArea";
import { useToast } from "../components/toast-context";
import { useNav } from "../nav/nav-context";
import { GENDER_OPTIONS } from "../patients/format";
import type { OwnPatient } from "../patients/types";

type Step = "personal" | "history" | "allergies" | "medications" | "submit";
const STEPS: { key: Step; label: string }[] = [
  { key: "personal", label: "Personal information" },
  { key: "history", label: "Medical history" },
  { key: "allergies", label: "Allergies" },
  { key: "medications", label: "Current medications" },
  { key: "submit", label: "Review & submit" },
];
const STEP_DONE: Record<Step, string | null> = { personal: "personal_details", history: "medical_history", allergies: "allergies", medications: "medications", submit: null };
const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

const dobRule = (v: string): string | null => {
  if (!v) return REQUIRED;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "Please enter a valid date.";
  return d > new Date() ? "Date of birth cannot be in the future." : null;
};
const ageText = (dob: string) => {
  if (!dob) return "";
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return "";
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a >= 0 ? `${a} years` : "";
};

interface SectionProps { data: OwnPatient; onData: (d: OwnPatient) => void }

function PersonalSection({ data, onData, onSaved }: SectionProps & { onSaved: () => void }) {
  const toast = useToast();
  const p = data.patient;
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(
    {
      given_name: p.given_name, family_name: p.family_name, date_of_birth: str(p.date_of_birth).slice(0, 10), sex_at_birth: str(p.sex_at_birth),
      phone: str(p.phone), address_line1: str(p.address_line1), city: str(p.city), state_region: str(p.state_region), postal_code: str(p.postal_code),
      emergency_contact_name: str(p.emergency_contact_name), emergency_contact_phone: str(p.emergency_contact_phone), emergency_contact_relationship: str(p.emergency_contact_relationship),
    },
    {
      given_name: textRule(100), family_name: textRule(100), date_of_birth: dobRule, sex_at_birth: requiredRule, phone: phoneRule,
      address_line1: textRule(200), city: textRule(100), state_region: optionalRule(maxLengthRule(100)), postal_code: optionalRule(maxLengthRule(30)),
      emergency_contact_name: textRule(200), emergency_contact_phone: phoneRule, emergency_contact_relationship: textRule(80),
    },
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  type K = keyof typeof values;
  const f = (k: K) => ({ value: values[k], onChange: (v: string) => setField(k, v), onBlur: () => blurField(k), error: errors[k] });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !validateAll()) return;
    setBusy(true);
    setMessage("");
    try {
      const body: Record<string, string> = {};
      for (const k of Object.keys(values) as K[]) if (values[k].trim()) body[k] = values[k].trim();
      const { data: next } = await request<OwnPatient>("/patient-profile/me", { method: "PUT", body });
      onData(next);
      toast.success("Personal information saved.");
      onSaved();
    } catch (err) {
      const fe = serverFieldErrors(err, Object.fromEntries(Object.keys(values).map((k) => [k, k])) as Record<string, K>);
      if (Object.keys(fe).length) applyServerErrors(fe);
      else setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void save(e)} noValidate>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Personal information</h3><p>Prefilled from your account. Please check it and complete what is missing.</p></div></div>
        <div className="form-grid">
          <FormField id="given_name" label="First name" icon={UserRound} {...f("given_name")} />
          <FormField id="family_name" label="Last name" icon={UserRound} {...f("family_name")} />
          <FormField id="email" label="Email address" icon={UserRound} value={p.email ?? ""} onChange={() => undefined} disabled />
          <FormField id="phone" label="Contact number" icon={Phone} type="tel" {...f("phone")} />
          <FormField id="date_of_birth" label={`Date of birth${ageText(values.date_of_birth) ? ` (${ageText(values.date_of_birth)})` : ""}`} icon={CalendarDays} type="date" {...f("date_of_birth")} />
          <FormSelect id="sex_at_birth" label="Gender" value={values.sex_at_birth} options={GENDER_OPTIONS} onChange={(v) => setField("sex_at_birth", v)} onBlur={() => blurField("sex_at_birth")} error={errors.sex_at_birth} />
        </div>
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Address</h3></div></div>
        <div className="form-grid">
          <FormField id="address_line1" label="Residential address" icon={Home} {...f("address_line1")} />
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
          <FormField id="emergency_contact_relationship" label="Relationship to you" icon={UserRound} {...f("emergency_contact_relationship")} />
        </div>
      </section>
      {message && <div className="form-message" role="alert">{message}</div>}
      <div className="menu-actions"><button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save and continue"}</button></div>
    </form>
  );
}

function HistorySection({ data, onData, onSaved }: SectionProps & { onSaved: () => void }) {
  const toast = useToast();
  const h = data.medical_history;
  const [text, setText] = useState({ medical_history: str(h.medical_history), chronic_illnesses: str(h.chronic_illnesses), previous_treatments: str(h.previous_treatments), hospitalizations: str(h.hospitalizations), family_history: str(h.family_history), other_information: str(h.other_information) });
  const [noConditions, setNoConditions] = useState(!!h.no_known_conditions);
  const [surgeries, setSurgeries] = useState<{ procedure: string; year: string }[]>((h.previous_surgeries ?? []).map((s) => ({ procedure: s.procedure, year: str(s.year) })));
  const [cond, setCond] = useState({ condition_name: "", clinical_status: "active", onset_date: "", notes: "" });
  const [condError, setCondError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const addCondition = async () => {
    if (!cond.condition_name.trim()) { setCondError("Please enter the condition name."); return; }
    setBusy(true);
    try {
      const body: Record<string, string> = { condition_name: cond.condition_name.trim(), clinical_status: cond.clinical_status };
      if (cond.onset_date) body.onset_date = cond.onset_date;
      if (cond.notes.trim()) body.notes = cond.notes.trim();
      const { data: next } = await request<OwnPatient>("/patient-profile/me/conditions", { method: "POST", body });
      onData(next);
      setCond({ condition_name: "", clinical_status: "active", onset_date: "", notes: "" });
      setCondError("");
      setNoConditions(false);
    } catch (err) {
      setCondError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!text.medical_history.trim() && !noConditions && data.conditions.length === 0) { setError("Please describe your medical history, add a condition, or tick “No known conditions”."); return; }
    setBusy(true);
    setError("");
    try {
      const body: Record<string, unknown> = { no_known_conditions: noConditions && data.conditions.length === 0 };
      for (const [k, v] of Object.entries(text)) if (v.trim() || (h as unknown as Record<string, unknown>)[k]) body[k] = v.trim();
      body.previous_surgeries = surgeries.filter((s) => s.procedure.trim()).map((s) => ({ procedure: s.procedure.trim(), ...(s.year ? { year: Number(s.year) } : {}) }));
      const { data: next } = await request<OwnPatient>("/patient-profile/me/medical-history", { method: "POST", body });
      onData(next);
      toast.success("Medical history saved.");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const t = (k: keyof typeof text, label: string) => <FormTextArea id={k} label={label} rows={3} value={text[k]} onChange={(v) => setText((s) => ({ ...s, [k]: v }))} />;
  return (
    <>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Medical history</h3><p>Tell us about your health. You can add more later.</p></div></div>
        {t("medical_history", "Previous medical conditions and existing diseases")}
        {t("chronic_illnesses", "Chronic illnesses (optional)")}
        {t("hospitalizations", "Previous hospitalizations (optional)")}
        {t("previous_treatments", "Relevant previous treatments (optional)")}
        {t("family_history", "Family medical history (optional)")}
        {t("other_information", "Other relevant health information (optional)")}
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Previous surgeries</h3></div></div>
        {surgeries.map((s, i) => (
          <div className="form-grid" key={i}>
            <FormField id={`surgery_${i}`} label="Procedure" icon={UserRound} value={s.procedure} onChange={(v) => setSurgeries((a) => a.map((x, j) => (j === i ? { ...x, procedure: v } : x)))} />
            <FormField id={`surgery_year_${i}`} label="Year" icon={CalendarDays} type="number" value={s.year} onChange={(v) => setSurgeries((a) => a.map((x, j) => (j === i ? { ...x, year: v } : x)))} />
          </div>
        ))}
        <button type="button" className="secondary-button small" onClick={() => setSurgeries((a) => [...a, { procedure: "", year: "" }])}><Plus size={14} /> Add surgery</button>
      </section>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Medical conditions</h3><p>Add each condition separately.</p></div></div>
        {data.conditions.length > 0 && <ul className="plain-list">{data.conditions.map((c) => <li key={c.id}><strong>{c.condition_name}</strong> · {c.clinical_status}{c.onset_date ? ` · since ${formatDay(c.onset_date)}` : ""}</li>)}</ul>}
        <label className="check-row"><input type="checkbox" checked={noConditions} disabled={data.conditions.length > 0} onChange={(e) => setNoConditions(e.target.checked)} /> No known medical conditions</label>
        {!noConditions && (
          <>
            <div className="form-grid">
              <FormField id="condition_name" label="Condition" icon={UserRound} value={cond.condition_name} onChange={(v) => setCond((c) => ({ ...c, condition_name: v }))} error={condError} />
              <FormSelect id="clinical_status" label="Status" value={cond.clinical_status} onChange={(v) => setCond((c) => ({ ...c, clinical_status: v }))} options={[{ value: "active", label: "Active" }, { value: "resolved", label: "Resolved" }, { value: "inactive", label: "Inactive" }]} placeholder="Status" />
              <FormField id="onset_date" label="Since (optional)" icon={CalendarDays} type="date" value={cond.onset_date} onChange={(v) => setCond((c) => ({ ...c, onset_date: v }))} />
              <FormField id="cond_notes" label="Notes (optional)" icon={UserRound} value={cond.notes} onChange={(v) => setCond((c) => ({ ...c, notes: v }))} />
            </div>
            <button type="button" className="secondary-button small" disabled={busy} onClick={() => void addCondition()}><Plus size={14} /> Add condition</button>
          </>
        )}
      </section>
      {error && <div className="form-message" role="alert">{error}</div>}
      <div className="menu-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save and continue"}</button></div>
    </>
  );
}

function AllergySection({ data, onData, onSaved }: SectionProps & { onSaved: () => void }) {
  const [none, setNone] = useState(!!data.medical_history.no_known_allergies);
  const [a, setA] = useState({ substance: "", reaction: "", severity: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!a.substance.trim()) { setErr("Please enter the allergen."); return; }
    setBusy(true);
    try {
      const body: Record<string, string> = { substance: a.substance.trim() };
      if (a.reaction.trim()) body.reaction = a.reaction.trim();
      if (a.severity) body.severity = a.severity;
      const { data: next } = await request<OwnPatient>("/patient-profile/me/allergies", { method: "POST", body });
      onData(next);
      setA({ substance: "", reaction: "", severity: "" });
      setErr("");
      setNone(false);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const next = async () => {
    if (!none && data.allergies.length === 0) { setErr("Please add an allergy or tick “No known allergies”."); return; }
    setBusy(true);
    try {
      const { data: d } = await request<OwnPatient>("/patient-profile/me/medical-history", { method: "POST", body: { no_known_allergies: none && data.allergies.length === 0 } });
      onData(d);
      onSaved();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Allergies</h3><p>Medication, food and other allergies.</p></div></div>
        {data.allergies.length > 0 && <ul className="plain-list">{data.allergies.map((x) => <li key={x.id}><strong>{x.substance}</strong>{x.reaction ? ` · ${x.reaction}` : ""}{x.severity ? ` · ${x.severity.replace("_", " ")}` : ""}</li>)}</ul>}
        <label className="check-row"><input type="checkbox" checked={none} disabled={data.allergies.length > 0} onChange={(e) => setNone(e.target.checked)} /> No known allergies</label>
        {!none && (
          <>
            <div className="form-grid">
              <FormField id="substance" label="Allergen (medication, food or other)" icon={UserRound} value={a.substance} onChange={(v) => setA((s) => ({ ...s, substance: v }))} error={err && !a.substance.trim() ? err : undefined} />
              <FormField id="reaction" label="Reaction / symptoms (optional)" icon={UserRound} value={a.reaction} onChange={(v) => setA((s) => ({ ...s, reaction: v }))} />
              <FormSelect id="severity" label="Severity (optional)" value={a.severity} onChange={(v) => setA((s) => ({ ...s, severity: v }))} options={[{ value: "mild", label: "Mild" }, { value: "moderate", label: "Moderate" }, { value: "severe", label: "Severe" }, { value: "life_threatening", label: "Life-threatening" }]} placeholder="Unknown" />
            </div>
            <button type="button" className="secondary-button small" disabled={busy} onClick={() => void add()}><Plus size={14} /> Add allergy</button>
          </>
        )}
      </section>
      {err && <div className="form-message" role="alert">{err}</div>}
      <div className="menu-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => void next()}>Save and continue</button></div>
    </>
  );
}

function MedicationSection({ data, onData, onSaved }: SectionProps & { onSaved: () => void }) {
  const [none, setNone] = useState(!!data.medical_history.no_current_medications);
  const [m, setM] = useState({ medication_name: "", dose: "", frequency: "", start_date: "", end_date: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!m.medication_name.trim()) { setErr("Please enter the medication name."); return; }
    if (m.start_date && m.end_date && m.end_date < m.start_date) { setErr("The end date cannot be before the start date."); return; }
    setBusy(true);
    try {
      const body: Record<string, string> = { medication_name: m.medication_name.trim() };
      for (const k of ["dose", "frequency", "start_date", "end_date"] as const) if (m[k].trim()) body[k] = m[k].trim();
      const { data: next } = await request<OwnPatient>("/patient-profile/me/medications", { method: "POST", body });
      onData(next);
      setM({ medication_name: "", dose: "", frequency: "", start_date: "", end_date: "" });
      setErr("");
      setNone(false);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const next = async () => {
    if (!none && data.medications.length === 0) { setErr("Please add a medication or tick “No current medications”."); return; }
    setBusy(true);
    try {
      const { data: d } = await request<OwnPatient>("/patient-profile/me/medical-history", { method: "POST", body: { no_current_medications: none && data.medications.length === 0 } });
      onData(d);
      onSaved();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Current medications</h3><p>Include prescription and over-the-counter medicines.</p></div></div>
        {data.medications.length > 0 && <ul className="plain-list">{data.medications.map((x) => <li key={x.id}><strong>{x.medication_name}</strong>{x.dose ? ` · ${x.dose}` : ""}{x.frequency ? ` · ${x.frequency}` : ""}</li>)}</ul>}
        <label className="check-row"><input type="checkbox" checked={none} disabled={data.medications.length > 0} onChange={(e) => setNone(e.target.checked)} /> No current medications</label>
        {!none && (
          <>
            <div className="form-grid">
              <FormField id="medication_name" label="Medication name" icon={UserRound} value={m.medication_name} onChange={(v) => setM((s) => ({ ...s, medication_name: v }))} />
              <FormField id="dose" label="Dosage (optional)" icon={UserRound} value={m.dose} onChange={(v) => setM((s) => ({ ...s, dose: v }))} />
              <FormField id="frequency" label="Frequency (optional)" icon={UserRound} value={m.frequency} onChange={(v) => setM((s) => ({ ...s, frequency: v }))} />
              <FormField id="start_date" label="Start date (optional)" icon={CalendarDays} type="date" value={m.start_date} onChange={(v) => setM((s) => ({ ...s, start_date: v }))} />
              <FormField id="end_date" label="End date (optional)" icon={CalendarDays} type="date" value={m.end_date} onChange={(v) => setM((s) => ({ ...s, end_date: v }))} />
            </div>
            <button type="button" className="secondary-button small" disabled={busy} onClick={() => void add()}><Plus size={14} /> Add medication</button>
          </>
        )}
      </section>
      {err && <div className="form-message" role="alert">{err}</div>}
      <div className="menu-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => void next()}>Save and continue</button></div>
    </>
  );
}

const MISSING_LABEL: Record<string, string> = { personal_details: "Personal information (date of birth, contact number and emergency contact)", medical_history: "Medical history", allergies: "Allergies", conditions: "Medical conditions", medications: "Current medications" };

function SubmitSection({ data, onData }: { data: OwnPatient; onData: (d: OwnPatient) => void }) {
  const toast = useToast();
  const { refreshUser } = useAuth();
  const { reload } = useNav();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const o = data.onboarding;
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await request("/patient-profile/me/complete", { method: "POST" });
      const { data: next } = await request<OwnPatient>("/patient-profile/me");
      onData(next);
      toast.success("Your intake was submitted.");
      await refreshUser();
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="dashboard-panel section-card">
      <div className="panel-heading"><div><h3>Review & submit</h3></div></div>
      {o.completed ? (
        <div className="alert-panel alert-success" role="status"><CheckCircle2 size={22} /><div><strong>Your intake has been submitted</strong><p className="cell-sub">You can still update your information in the other sections; your clinic always sees the latest version.</p></div></div>
      ) : o.ready_to_complete ? (
        <p>Everything required is filled in. Submit your intake so your clinic and doctor can review it.</p>
      ) : (
        <>
          <p>Please complete the following before submitting:</p>
          <ul className="plain-list">{o.missing.map((m) => <li key={m}>{MISSING_LABEL[m] ?? m}</li>)}</ul>
        </>
      )}
      {error && <div className="form-message" role="alert">{error}</div>}
      {!o.completed && <div className="menu-actions"><button type="button" className="primary-button" disabled={busy || !o.ready_to_complete} onClick={() => void submit()}>{busy ? "Submitting…" : "Submit intake"}</button></div>}
    </section>
  );
}

export function PatientIntakeForm({ initial }: { initial: OwnPatient }) {
  const [data, setData] = useState(initial);
  const [step, setStep] = useState<Step>("personal");
  const idx = STEPS.findIndex((s) => s.key === step);
  const go = (i: number) => { setStep(STEPS[Math.min(i, STEPS.length - 1)].key); window.scrollTo({ top: 0 }); };
  const status = data.onboarding.completed ? "Submitted" : data.medical_history.status ? "Draft" : "Not started";
  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>My Profile & Intake</h1>
          <p>Complete your personal and medical information. You can save and come back later. <span className="chip">{status}</span></p>
        </div>
      </div>
      <nav className="stepper" aria-label="Intake sections">
        {STEPS.map((s, i) => {
          const done = STEP_DONE[s.key] ? data.onboarding.steps[STEP_DONE[s.key]!] : data.onboarding.completed;
          return (
            <button key={s.key} type="button" className={`step${step === s.key ? " active" : ""}${done ? " done" : ""}`} aria-current={step === s.key ? "step" : undefined} onClick={() => setStep(s.key)}>
              <span className="step-no">{done ? "✓" : i + 1}</span><span className="step-label">{s.label}</span>
            </button>
          );
        })}
      </nav>
      {step === "personal" && <PersonalSection data={data} onData={setData} onSaved={() => go(idx + 1)} />}
      {step === "history" && <HistorySection data={data} onData={setData} onSaved={() => go(idx + 1)} />}
      {step === "allergies" && <AllergySection data={data} onData={setData} onSaved={() => go(idx + 1)} />}
      {step === "medications" && <MedicationSection data={data} onData={setData} onSaved={() => go(idx + 1)} />}
      {step === "submit" && <SubmitSection data={data} onData={setData} />}
    </>
  );
}

export default function PatientIntake() {
  const [state, setState] = useState<{ data?: OwnPatient; error?: string }>({});
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<OwnPatient>("/patient-profile/me");
        if (!cancelled) setState({ data });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, []);
  if (state.error) return <div className="form-message" role="alert">{state.error}</div>;
  if (!state.data) return <p className="field-hint" role="status">Loading your profile…</p>;
  return <PatientIntakeForm initial={state.data} />;
}
