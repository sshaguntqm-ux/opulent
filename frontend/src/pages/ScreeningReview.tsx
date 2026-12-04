import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Flag, Search } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { formatDate } from "../clinic/format";
import FormSelect from "../components/FormSelect";
import FormTextArea from "../components/FormTextArea";
import { useToast } from "../components/toast-context";
import { DECISION_LABEL, SCREENING_LABEL, SEVERITY_LABEL } from "../patients/format";
import type { ReviewDetail, ReviewItem } from "../patients/screeningTypes";
import StatusPill from "../patients/StatusPill";
import { KV, KVSection } from "../prof/KV";

const BASE = "/doctor/screening";
const PAGE_SIZE = 10;

const showAnswer = (a: unknown, type: string): string => {
  if (a === null || a === undefined || a === "") return "No answer";
  if (type === "yes_no") return a === true ? "Yes" : a === false ? "No" : String(a);
  if (Array.isArray(a)) return a.join(", ");
  return String(a);
};

export function ReviewTable({ items, onOpen }: { items: ReviewItem[]; onOpen: (i: ReviewItem) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Patient</th><th>Submitted</th><th>Status</th><th>Risk flags</th><th>Decision</th><th>Action</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td><button type="button" className="link-button" onClick={() => onOpen(i)}>{i.patient_name}</button></td>
              <td>{formatDate(i.submitted_at)}</td>
              <td><StatusPill value={i.status} labels={SCREENING_LABEL} /></td>
              <td>{i.flags === 0 ? "None" : <>{i.flags}{i.high_flags > 0 && <small className="cell-sub">{i.high_flags} high</small>}</>}</td>
              <td>{i.decision ? DECISION_LABEL[i.decision] ?? i.decision : "—"}</td>
              <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => onOpen(i)}>{i.decision ? "View" : "Review"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("pending");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data?: { total: number; limit: number; items: ReviewItem[] }; error?: string } | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);
  const key = JSON.stringify({ tab, search, page });
  const loading = result?.key !== key;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const qs = new URLSearchParams({ status: tab, page: String(page), limit: String(PAGE_SIZE) });
      if (search) qs.set("search", search);
      try {
        const { data } = await request<{ total: number; limit: number; items: ReviewItem[] }>(`/screening/review?${qs.toString()}`);
        if (!cancelled) setResult({ key, data });
      } catch (err) {
        if (!cancelled) setResult({ key, error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [key, tab, search, page]);
  const data = result?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  return (
    <>
      <div className="dashboard-welcome"><div><h1>Patient Screening Review</h1><p>Screenings of your assigned patients. Questionnaire answers only flag risks: the suitability decision is yours.</p></div></div>
      <section className="dashboard-panel">
        <div className="role-tabs" role="tablist" aria-label="Screenings">
          {[["pending", "Awaiting review"], ["reviewed", "Reviewed"], ["all", "All"]].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={`role-tab${tab === k ? " active" : ""}`} onClick={() => { setTab(k); setPage(1); }}>{l}</button>
          ))}
        </div>
        <div className="list-toolbar">
          <div className="dashboard-search list-search"><Search size={18} /><input placeholder="Search by patient name…" aria-label="Search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></div>
        </div>
        {result?.error && <div className="form-message" role="alert">{result.error}</div>}
        {loading && !data && <p className="field-hint" role="status">Loading…</p>}
        {data && (
          <>
            {data.items.length === 0 ? <p className="queue-description">Nothing here.</p> : <ReviewTable items={data.items} onOpen={(i) => navigate(`${BASE}/${i.id}`)} />}
            <div className="pagination">
              <span className="cell-sub">{data.total} screening{data.total === 1 ? "" : "s"}{loading ? " · updating…" : ""}</span>
              <div>
                <button type="button" className="secondary-button small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span className="page-indicator">Page {page} of {pages}</span>
                <button type="button" className="secondary-button small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}

/** The review page: answers by category, flags, intake summary, earlier reviews and the decision form. Presentational + form. */
export function ReviewView({ data, onDecided }: { data: ReviewDetail; onDecided: (d: ReviewDetail) => void }) {
  const toast = useToast();
  const [decision, setDecision] = useState("");
  const [notes, setNotes] = useState("");
  const [risks, setRisks] = useState("");
  const [follow, setFollow] = useState("");
  const [info, setInfo] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const p = data.patient;

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!decision) e.decision = "Choose a decision.";
    if (notes.trim().length < 3) e.notes = "Clinical notes are required.";
    if (decision === "further_assessment" && !info.trim() && !follow.trim()) e.info = "Say what you need from the patient, or the follow-up required.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setMessage("");
    try {
      const body: Record<string, string> = { decision, clinical_notes: notes.trim() };
      if (risks.trim()) body.identified_risks = risks.trim();
      if (follow.trim()) body.follow_up = follow.trim();
      if (decision === "further_assessment" && info.trim()) body.info_requested = info.trim();
      const { data: next } = await request<ReviewDetail>(`/screening/review/${data.id}/decision`, { method: "POST", body });
      toast.success("Decision recorded.");
      onDecided(next);
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="dashboard-welcome">
        <div>
          <Link to={BASE} className="back-link"><ArrowLeft size={15} /> Back to Screening Review</Link>
          <h1>{p.given_name} {p.family_name}</h1>
          <p><StatusPill value={data.status} labels={SCREENING_LABEL} /> <span className="cell-sub inline">Submitted {formatDate(data.submitted_at)}</span></p>
        </div>
        <div className="page-actions"><Link to={`/doctor/patients/${p.id}`} className="secondary-button button-link">Open patient record</Link></div>
      </div>

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Risk flags</h3><p>Identified automatically from configured rules and the patient&apos;s intake. They request your review; they are not a diagnosis.</p></div></div>
        {data.flags.length === 0 ? <p className="queue-description">No risk flags were raised.</p> : (
          <ul className="flag-list">
            {data.flags.map((f) => (
              <li key={f.id} className={`flag flag-${f.severity}`}>
                <Flag size={15} /> <StatusPill value={f.severity} labels={SEVERITY_LABEL} /> <span>{f.message}</span> <small className="cell-sub inline">{f.source === "intake" ? "from intake" : "from screening"}{f.requires_review ? "" : " · informational"}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.categories.map((c) => (
        <section className="dashboard-panel section-card" key={c.category}>
          <div className="panel-heading"><div><h3>{c.category}</h3></div></div>
          <dl className="answer-list">
            {c.items.map((i) => (
              <div key={i.id} className={`answer${i.flagged ? " flagged" : ""}`}>
                <dt>{i.question_text}</dt>
                <dd>{showAnswer(i.answer, i.answer_type)}{i.flagged && <span className="menu-tag">Flagged</span>}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <KVSection title="Intake summary" hint="Reported by the patient">
        <KV label="Conditions" value={data.intake.conditions.map((c) => c.condition_name).join(", ")} wide />
        <KV label="Allergies" value={data.intake.allergies.map((a) => `${a.substance}${a.severity ? ` (${a.severity})` : ""}`).join(", ")} wide />
        <KV label="Current medications" value={data.intake.medications.map((m) => `${m.medication_name}${m.dose ? ` ${m.dose}` : ""}`).join(", ")} wide />
        <KV label="Medical history" value={String(data.intake.medical_history.medical_history ?? "")} wide />
      </KVSection>

      {data.reviews.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Reviews of this screening</h3></div></div>
          <ol className="history-list">
            {data.reviews.map((r) => (
              <li key={r.id}>
                <div className="history-head"><strong>{DECISION_LABEL[r.decision] ?? r.decision}</strong><span className="cell-sub">{formatDate(r.reviewed_at)} · {r.doctor}</span></div>
                <blockquote className="history-reason">{r.clinical_notes}</blockquote>
                {r.identified_risks && <div className="cell-sub">Identified risks: {r.identified_risks}</div>}
                {r.follow_up && <div className="cell-sub">Follow-up: {r.follow_up}</div>}
                {r.info_requested && <div className="cell-sub">Information requested: {r.info_requested}</div>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {data.other_submissions.length > 0 && (
        <section className="dashboard-panel section-card">
          <div className="panel-heading"><div><h3>Other submissions by this patient</h3></div></div>
          <ul className="plain-list">{data.other_submissions.map((s) => <li key={s.id}><Link to={`${BASE}/${s.id}`}>{formatDate(s.submitted_at)}</Link> · {s.decision ? DECISION_LABEL[s.decision] ?? s.decision : "not reviewed"}</li>)}</ul>
        </section>
      )}

      <section className="dashboard-panel section-card">
        <div className="panel-heading"><div><h3>Clinical decision</h3><p>{data.is_latest ? "Recorded with your name and the date. Earlier decisions are kept." : "Only the patient's most recent screening can be decided."}</p></div></div>
        {data.is_latest ? (
          <>
            <FormSelect id="decision" label="Decision" value={decision} onChange={setDecision} error={errors.decision} placeholder="Choose…"
              options={[{ value: "suitable", label: DECISION_LABEL.suitable }, { value: "further_assessment", label: DECISION_LABEL.further_assessment }, { value: "not_suitable", label: DECISION_LABEL.not_suitable }]} />
            <FormTextArea id="notes" label="Clinical notes (required)" rows={4} value={notes} onChange={setNotes} error={errors.notes} />
            <FormTextArea id="risks" label="Identified risks (optional)" rows={2} value={risks} onChange={setRisks} />
            <FormTextArea id="follow" label="Follow-up requirements (optional)" rows={2} value={follow} onChange={setFollow} />
            {decision === "further_assessment" && <FormTextArea id="info" label="Additional information needed from the patient" rows={3} value={info} onChange={setInfo} error={errors.info} />}
            {message && <div className="form-message" role="alert">{message}</div>}
            <div className="menu-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => void submit()}>{busy ? "Saving…" : "Record decision"}</button></div>
          </>
        ) : <p className="queue-description">This is an earlier submission.</p>}
      </section>
    </>
  );
}

function Detail({ id }: { id: string }) {
  const [state, setState] = useState<{ data?: ReviewDetail; error?: string }>({});
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<ReviewDetail>(`/screening/review/${id}`);
        if (!cancelled) setState({ data });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [id]);
  if (state.error) return <div className="form-message" role="alert">{state.error} <Link to={BASE}>Back</Link></div>;
  if (!state.data) return <p className="field-hint" role="status">Loading screening…</p>;
  return <ReviewView key={state.data.reviews.length} data={state.data} onDecided={(d) => setState({ data: d })} />;
}

export default function ScreeningReview() {
  const { pathname } = useLocation();
  const id = pathname.slice(BASE.length).split("/").filter(Boolean)[0];
  return id ? <Detail id={id} /> : <List />;
}
