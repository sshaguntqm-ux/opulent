import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { errorMessage, request } from "../api/client";
import FormField from "../components/FormField";
import FormSelect from "../components/FormSelect";
import FormTextArea from "../components/FormTextArea";
import Modal from "../components/Modal";
import { useToast } from "../components/toast-context";
import { SEVERITY_LABEL } from "../patients/format";
import type { AnswerType, Question, RiskRule } from "../patients/screeningTypes";
import StatusPill from "../patients/StatusPill";
import { ClipboardList } from "lucide-react";

const TYPE_LABEL: Record<AnswerType, string> = { yes_no: "Yes / No", single: "Single choice", multiple: "Multiple choice", text: "Text", date: "Date", number: "Number" };
const OPERATORS = [["equals", "equals"], ["not_equals", "does not equal"], ["contains", "contains"], ["gt", "is greater than"], ["gte", "is at least"], ["lt", "is less than"], ["lte", "is at most"], ["any", "has any answer"]];

interface Draft { category: string; question_text: string; help_text: string; answer_type: AnswerType; options: string; required: boolean; sort_order: string; treatment_types: string; rules: RiskRule[] }
const blank = (): Draft => ({ category: "", question_text: "", help_text: "", answer_type: "yes_no", options: "", required: true, sort_order: "0", treatment_types: "", rules: [] });
const toDraft = (q: Question): Draft => ({ category: q.category, question_text: q.question_text, help_text: q.help_text ?? "", answer_type: q.answer_type, options: q.options.join("\n"), required: q.required, sort_order: String(q.sort_order), treatment_types: q.treatment_types.join(", "), rules: q.risk_rules ?? [] });

export function QuestionTable({ items, onEdit, onToggle }: { items: Question[]; onEdit: (q: Question) => void; onToggle: (q: Question) => void }) {
  const cats = [...new Set(items.map((q) => q.category))];
  return (
    <>
      {cats.map((c) => (
        <section className="dashboard-panel section-card" key={c}>
          <div className="panel-heading"><div><h3>{c}</h3></div></div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Question</th><th>Type</th><th>Required</th><th>Treatments</th><th>Review rules</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {items.filter((q) => q.category === c).map((q) => (
                  <tr key={q.id} className={q.active ? undefined : "row-muted"}>
                    <td>{q.question_text}{q.options.length > 0 && <small className="cell-sub">{q.options.join(" · ")}</small>}</td>
                    <td>{TYPE_LABEL[q.answer_type]}</td>
                    <td>{q.required ? "Yes" : "No"}</td>
                    <td>{q.treatment_types.length ? q.treatment_types.join(", ") : "All"}</td>
                    <td>{q.risk_rules?.length ? `${q.risk_rules.length} rule${q.risk_rules.length === 1 ? "" : "s"}` : "—"}</td>
                    <td><StatusPill value={q.active ? "active" : "locked"} labels={{ active: "Active", locked: "Inactive" }} /></td>
                    <td className="cell-actions">
                      <button type="button" className="secondary-button small" onClick={() => onEdit(q)}>Edit</button>
                      <button type="button" className="secondary-button small" onClick={() => onToggle(q)}>{q.active ? "Deactivate" : "Activate"}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}

function QuestionModal({ initial, id, onClose, onSaved }: { initial: Draft; id?: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const choice = d.answer_type === "single" || d.answer_type === "multiple";
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((x) => ({ ...x, [k]: v })); setErrors((e) => { const n = { ...e }; delete n[k]; return n; }); };
  const options = d.options.split("\n").map((o) => o.trim()).filter(Boolean);

  const save = async () => {
    const e: Record<string, string> = {};
    if (d.category.trim().length < 2) e.category = "Enter a category.";
    if (d.question_text.trim().length < 3) e.question_text = "Enter the question.";
    if (choice && options.length < 2) e.options = "Enter at least two options, one per line.";
    if (d.rules.some((r) => !r.message.trim() || (r.operator !== "any" && (r.value === undefined || r.value === "")))) e.rules = "Every rule needs a value and a message.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setMessage("");
    try {
      const body = {
        category: d.category.trim(), question_text: d.question_text.trim(), help_text: d.help_text.trim(), answer_type: d.answer_type,
        options: choice ? options : [], required: d.required, sort_order: Number(d.sort_order) || 0,
        treatment_types: d.treatment_types.split(",").map((t) => t.trim()).filter(Boolean),
        risk_rules: d.rules.map((r) => ({ ...r, value: r.operator === "any" ? undefined : ["gt", "gte", "lt", "lte"].includes(r.operator) ? Number(r.value) : r.value })),
      };
      await request(id ? `/screening/questions/${id}` : "/screening/questions", { method: id ? "PATCH" : "POST", body });
      toast.success(id ? "Question updated." : "Question added.");
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
      setBusy(false);
    }
  };
  const setRule = (i: number, patch: Partial<RiskRule>) => set("rules", d.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Modal title={id ? "Edit question" : "Add question"} onClose={onClose} wide>
      <div className="form-grid">
        <FormField id="category" label="Category" icon={ClipboardList} value={d.category} onChange={(v) => set("category", v)} error={errors.category} />
        <FormSelect id="answer_type" label="Answer type" value={d.answer_type} onChange={(v) => set("answer_type", v as AnswerType)} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} placeholder="Type" />
      </div>
      <FormTextArea id="question_text" label="Question" rows={2} value={d.question_text} onChange={(v) => set("question_text", v)} error={errors.question_text} />
      <FormTextArea id="help_text" label="Help text (optional)" rows={2} value={d.help_text} onChange={(v) => set("help_text", v)} />
      {choice && <FormTextArea id="options" label="Options (one per line)" rows={4} value={d.options} onChange={(v) => set("options", v)} error={errors.options} />}
      <div className="form-grid">
        <FormField id="treatment_types" label="Applies to treatments (comma separated, empty = all)" icon={ClipboardList} value={d.treatment_types} onChange={(v) => set("treatment_types", v)} />
        <FormField id="sort_order" label="Display order" icon={ClipboardList} type="number" value={d.sort_order} onChange={(v) => set("sort_order", v)} />
      </div>
      <label className="check-row"><input type="checkbox" checked={d.required} onChange={(e) => set("required", e.target.checked)} /> Required</label>
      <h4>Review rules <span className="cell-sub inline">When an answer matches, the patient is flagged for the doctor&apos;s review. Rules never decide suitability.</span></h4>
      {d.rules.map((r, i) => (
        <div className="rule-row" key={i}>
          <select className="form-select" aria-label="Operator" value={r.operator} onChange={(e) => setRule(i, { operator: e.target.value as RiskRule["operator"] })}>{OPERATORS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {r.operator !== "any" && (
            choice && ["equals", "not_equals", "contains"].includes(r.operator)
              ? <select className="form-select" aria-label="Value" value={String(r.value ?? "")} onChange={(e) => setRule(i, { value: e.target.value })}><option value="">Option…</option>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
              : d.answer_type === "yes_no" ? <select className="form-select" aria-label="Value" value={String(r.value ?? "")} onChange={(e) => setRule(i, { value: e.target.value })}><option value="">Answer…</option><option value="yes">Yes</option><option value="no">No</option></select>
                : <input className="standalone-input" aria-label="Value" value={String(r.value ?? "")} onChange={(e) => setRule(i, { value: e.target.value })} />
          )}
          <select className="form-select" aria-label="Severity" value={r.severity} onChange={(e) => setRule(i, { severity: e.target.value as RiskRule["severity"] })}>{Object.entries(SEVERITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input className="standalone-input rule-msg" aria-label="Message for the doctor" placeholder="Message shown to the doctor" value={r.message} onChange={(e) => setRule(i, { message: e.target.value })} />
          <label className="check-row" title="Untick for an informational note that does not by itself require clinical review"><input type="checkbox" checked={r.requires_review !== false} onChange={(e) => setRule(i, { requires_review: e.target.checked })} /> Needs review</label>
          <button type="button" className="icon-button danger" aria-label="Remove rule" onClick={() => set("rules", d.rules.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
        </div>
      ))}
      {errors.rules && <span className="field-error" role="alert">{errors.rules}</span>}
      <button type="button" className="secondary-button small" onClick={() => set("rules", [...d.rules, { operator: "equals", value: d.answer_type === "yes_no" ? "yes" : "", severity: "moderate", message: "", requires_review: true }])}><Plus size={14} /> Add rule</button>
      {message && <div className="form-message" role="alert">{message}</div>}
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="primary-button" onClick={() => void save()} disabled={busy}>{busy ? "Saving…" : "Save question"}</button>
      </div>
    </Modal>
  );
}

export default function ScreeningSetup() {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ items?: Question[]; error?: string }>({});
  const [modal, setModal] = useState<{ id?: string; draft: Draft } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<{ items: Question[] }>("/screening/questions?include_inactive=true");
        if (!cancelled) setState({ items: data.items });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [version]);
  const reload = () => setVersion((n) => n + 1);
  const toggle = async (q: Question) => {
    try { await request(`/screening/questions/${q.id}/${q.active ? "deactivate" : "activate"}`, { method: "POST" }); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  const starter = async () => {
    try { await request("/screening/questions/starter", { method: "POST", body: {} }); toast.success("Starter questions added. Edit them to suit your clinic."); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <>
      <div className="dashboard-welcome">
        <div><h1>Screening Questions</h1><p>The medical suitability and psychological screening your patients complete. Answers already given keep the wording they were asked with.</p></div>
        <div className="page-actions"><button type="button" className="primary-button" onClick={() => setModal({ draft: blank() })}>Add question</button></div>
      </div>
      {state.error && <div className="form-message" role="alert">{state.error}</div>}
      {!state.items && !state.error && <p className="field-hint" role="status">Loading…</p>}
      {state.items && state.items.length === 0 && (
        <section className="dashboard-panel status-panel">
          <div className="success-panel">
            <ClipboardList size={48} />
            <h2>No screening questions yet</h2>
            <p>Start from a ready-made set of medical suitability and psychological questions with review rules, then edit anything you like.</p>
            <button type="button" className="primary-button" onClick={() => void starter()}>Load starter questions</button>
          </div>
        </section>
      )}
      {state.items && state.items.length > 0 && <QuestionTable items={state.items} onEdit={(q) => setModal({ id: q.id, draft: toDraft(q) })} onToggle={(q) => void toggle(q)} />}
      {modal && <QuestionModal initial={modal.draft} id={modal.id} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}
