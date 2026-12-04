import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Save, Send } from "lucide-react";
import { ApiError, errorMessage, request } from "../api/client";
import { formatDate } from "../clinic/format";
import { useToast } from "../components/toast-context";
import { DECISION_LABEL, SCREENING_LABEL } from "../patients/format";
import type { MyScreening, Question } from "../patients/screeningTypes";
import StatusPill from "../patients/StatusPill";

type Answers = Record<string, unknown>;

function isBlank(q: Question, v: unknown): boolean {
  if (v === undefined || v === null) return true;
  if (q.answer_type === "multiple") return !Array.isArray(v) || v.length === 0;
  if (q.answer_type === "yes_no") return typeof v !== "boolean";
  if (q.answer_type === "number") return typeof v !== "number" || Number.isNaN(v);
  return String(v).trim() === "";
}

interface FieldProps { q: Question; value: unknown; error?: string; disabled: boolean; onChange: (v: unknown) => void }

/** One answer widget per question type. Presentational. */
export function QuestionField({ q, value, error, disabled, onChange }: FieldProps) {
  const name = `q_${q.id}`;
  return (
    <fieldset className={`question${error ? " invalid" : ""}`} disabled={disabled} id={name}>
      <legend>{q.question_text}{q.required ? <span className="req" aria-label="required"> *</span> : <small className="menu-tag muted">Optional</small>}</legend>
      {q.help_text && <p className="cell-sub">{q.help_text}</p>}
      {q.answer_type === "yes_no" && (
        <div className="radio-row">
          {[true, false].map((b) => (
            <label key={String(b)} className="radio"><input type="radio" name={name} checked={value === b} onChange={() => onChange(b)} /> {b ? "Yes" : "No"}</label>
          ))}
        </div>
      )}
      {q.answer_type === "single" && (
        <div className="radio-col">
          {q.options.map((o) => <label key={o} className="radio"><input type="radio" name={name} checked={value === o} onChange={() => onChange(o)} /> {o}</label>)}
        </div>
      )}
      {q.answer_type === "multiple" && (
        <div className="radio-col">
          {q.options.map((o) => {
            const arr = Array.isArray(value) ? (value as string[]) : [];
            return (
              <label key={o} className="radio">
                <input type="checkbox" checked={arr.includes(o)} onChange={(e) => onChange(e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))} /> {o}
              </label>
            );
          })}
        </div>
      )}
      {q.answer_type === "text" && <textarea className="standalone-textarea" rows={3} aria-label={q.question_text} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} />}
      {q.answer_type === "date" && <input type="date" className="standalone-input" aria-label={q.question_text} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} />}
      {q.answer_type === "number" && <input type="number" className="standalone-input" aria-label={q.question_text} value={typeof value === "number" ? value : ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />}
      {error && <span className="field-error" role="alert">{error}</span>}
    </fieldset>
  );
}

export function ScreeningStatusBanner({ data }: { data: MyScreening }) {
  const s = data.status;
  if (s === "not_started" || s === "in_progress") return null;
  const icon = s === "cleared" ? <CheckCircle2 size={22} /> : s === "not_suitable" ? <AlertTriangle size={22} /> : <Clock size={22} />;
  const cls = s === "not_suitable" ? "alert-danger" : s === "cleared" ? "alert-success" : "";
  const text: Record<string, string> = {
    submitted: "Your screening has been submitted. Your doctor will go through it.",
    review_required: "Your screening has been submitted and your doctor will review some of your answers.",
    under_review: data.info_requested ? "Your doctor needs more information." : "Your doctor is reviewing your screening.",
    cleared: "Your doctor has reviewed your screening and recorded that you are suitable for treatment.",
    not_suitable: "Your doctor has reviewed your screening. Please speak to your clinic about the next steps.",
  };
  return (
    <div className={`alert-panel ${cls}`} role="status">
      {icon}
      <div>
        <strong>{SCREENING_LABEL[s] ?? s}</strong>
        <p className="cell-sub">{text[s] ?? ""}</p>
        {s === "under_review" && data.info_requested && <blockquote className="history-reason">{data.info_requested}</blockquote>}
      </div>
    </div>
  );
}

export function ScreeningForm({ initial }: { initial: MyScreening }) {
  const toast = useToast();
  const [data, setData] = useState(initial);
  const [answers, setAnswers] = useState<Answers>(initial.answers);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const editable = data.can_edit;

  const categories = [...new Set(data.questions.map((q) => q.category))];
  const set = (id: string, v: unknown) => { setAnswers((a) => ({ ...a, [id]: v })); setErrors((e) => { const n = { ...e }; delete n[id]; return n; }); };

  const serverErrors = (err: unknown) => {
    if (err instanceof ApiError && err.errors.length) {
      const map: Record<string, string> = {};
      for (const m of err.errors) { const [id, ...rest] = m.split(" "); if (data.questions.some((q) => q.id === id)) map[id] = rest.join(" "); }
      if (Object.keys(map).length) { setErrors(map); return true; }
    }
    return false;
  };

  const save = async () => {
    setBusy(true); setMessage("");
    try {
      const { data: next } = await request<MyScreening>("/screening/me/draft", { method: "POST", body: { answers: clean(answers) } });
      setData(next);
      toast.success("Draft saved.");
    } catch (err) {
      if (!serverErrors(err)) setMessage(errorMessage(err));
    } finally { setBusy(false); }
  };

  const submit = async () => {
    const found: Record<string, string> = {};
    for (const q of data.questions) if (q.required && isBlank(q, answers[q.id])) found[q.id] = "This question is required.";
    if (Object.keys(found).length) {
      setErrors(found);
      setMessage(`Please answer the ${Object.keys(found).length} highlighted question${Object.keys(found).length === 1 ? "" : "s"}.`);
      document.getElementById(`q_${Object.keys(found)[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true); setMessage("");
    try {
      const { data: next } = await request<MyScreening>("/screening/me/submit", { method: "POST", body: { answers: clean(answers) } });
      setData(next);
      setAnswers(next.answers);
      toast.success("Screening submitted.");
    } catch (err) {
      if (!serverErrors(err)) setMessage(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <h1>Medical Screening</h1>
          <p>Answer honestly: your doctor uses this to decide whether treatment is suitable for you. <StatusPill value={data.status} labels={SCREENING_LABEL} /></p>
        </div>
      </div>
      <ScreeningStatusBanner data={data} />
      {!data.has_questions && <p className="queue-description">Your clinic has not set up its screening questions yet. Please check back later.</p>}
      {data.has_questions && (
        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
          {categories.map((c) => (
            <section className="dashboard-panel section-card" key={c}>
              <div className="panel-heading"><div><h3>{c}</h3></div></div>
              <div className="question-list">
                {data.questions.filter((q) => q.category === c).map((q) => (
                  <QuestionField key={q.id} q={q} value={answers[q.id]} error={errors[q.id]} disabled={!editable || busy} onChange={(v) => set(q.id, v)} />
                ))}
              </div>
            </section>
          ))}
          {message && <div className="form-message" role="alert">{message}</div>}
          {editable && (
            <div className="menu-actions">
              <button type="button" className="secondary-button" disabled={busy} onClick={() => void save()}><Save size={16} /> Save draft</button>
              <button type="submit" className="primary-button" disabled={busy}><Send size={16} /> {busy ? "Working…" : "Submit screening"}</button>
            </div>
          )}
          {!editable && <p className="field-hint">This screening can no longer be edited.</p>}
        </form>
      )}
      {data.history.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Previous submissions</h3><p>Every submission is kept</p></div></div>
          <ol className="history-list">
            {data.history.map((h) => (
              <li key={h.id}>
                <div className="history-head"><strong>Submitted {formatDate(h.submitted_at)}</strong><span className="cell-sub">{h.decision ? `${DECISION_LABEL[h.decision] ?? h.decision} · ${formatDate(h.reviewed_at)}` : "Awaiting review"}</span></div>
                {h.info_requested && <blockquote className="history-reason">{h.info_requested}</blockquote>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

const clean = (a: Answers) => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export default function MedicalScreening() {
  const [state, setState] = useState<{ data?: MyScreening; error?: string }>({});
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<MyScreening>("/screening/me");
        if (!cancelled) setState({ data });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, []);
  if (state.error) return <div className="form-message" role="alert">{state.error}</div>;
  if (!state.data) return <p className="field-hint" role="status">Loading your screening…</p>;
  return <ScreeningForm initial={state.data} />;
}
