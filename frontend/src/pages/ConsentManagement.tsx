import { useEffect, useState } from "react";
import { errorMessage, request } from "../api/client";
import { formatDate } from "../clinic/format";
import FormField from "../components/FormField";
import FormTextArea from "../components/FormTextArea";
import Modal from "../components/Modal";
import { useToast } from "../components/toast-context";
import type { AdminConsentForm } from "../patients/screeningTypes";
import StatusPill from "../patients/StatusPill";
import { FileText } from "lucide-react";

export function ConsentTable({ items, onNew, onView, onToggle }: { items: AdminConsentForm[]; onNew: (f: AdminConsentForm) => void; onView: (f: AdminConsentForm) => void; onToggle: (f: AdminConsentForm) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr><th>Consent Form</th><th>Current Version</th><th>Status</th><th>Treatments</th><th>Published</th><th>Accepted (current)</th><th>Re-consent needed</th><th>Actions</th></tr></thead>
        <tbody>
          {items.map((f) => (
            <tr key={f.code}>
              <td><button type="button" className="link-button" onClick={() => onView(f)}>{f.title}</button></td>
              <td>Version {f.current_version}</td>
              <td><StatusPill value={f.status} labels={{ active: "Active", inactive: "Inactive" }} /></td>
              <td>{f.treatment_types.length ? f.treatment_types.join(", ") : "All"}</td>
              <td>{formatDate(f.published_at)}</td>
              <td>{f.accepted_current}</td>
              <td>{f.needs_reconsent > 0 ? <StatusPill value="reconsent_required" labels={{ reconsent_required: `${f.needs_reconsent} patient${f.needs_reconsent === 1 ? "" : "s"}` }} /> : "—"}</td>
              <td className="cell-actions">
                <button type="button" className="secondary-button small" onClick={() => onView(f)}>Versions</button>
                <button type="button" className="secondary-button small" onClick={() => onNew(f)}>New version</button>
                <button type="button" className="secondary-button small" onClick={() => onToggle(f)}>{f.status === "active" ? "Deactivate" : "Activate"}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface FormModalProps { mode: "create" | "version"; form?: AdminConsentForm; initialBody?: string; onClose: () => void; onSaved: () => void }

function FormModal({ mode, form, initialBody = "", onClose, onSaved }: FormModalProps) {
  const toast = useToast();
  const [title, setTitle] = useState(form?.title ?? "");
  const [body, setBody] = useState(initialBody);
  const [types, setTypes] = useState((form?.treatment_types ?? []).join(", "));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const e: Record<string, string> = {};
    if (title.trim().length < 3) e.title = "Enter a title.";
    if (body.trim().length < 20) e.body = "The consent text must be at least 20 characters.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setMessage("");
    try {
      const treatment_types = types.split(",").map((t) => t.trim()).filter(Boolean);
      const { message: m } = mode === "create"
        ? await request("/consent-forms", { method: "POST", body: { title: title.trim(), body: body.trim(), treatment_types } })
        : await request(`/consent-forms/${form!.code}/versions`, { method: "POST", body: { title: title.trim(), body: body.trim(), treatment_types } });
      toast.success(m);
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal title={mode === "create" ? "Create consent form" : `New version of ${form!.title}`} onClose={onClose} wide>
      {mode === "version" && <p className="cell-sub">Version {form!.current_version} is never edited. Saving publishes version {form!.current_version + 1}; patients who accepted an earlier version will be asked to consent again.</p>}
      <FormField id="title" label="Title" icon={FileText} value={title} onChange={setTitle} error={errors.title} />
      <FormTextArea id="body" label="Consent text" rows={12} value={body} onChange={setBody} error={errors.body} />
      <FormField id="types" label="Applies to treatments (comma separated, empty = all)" icon={FileText} value={types} onChange={setTypes} />
      {message && <div className="form-message" role="alert">{message}</div>}
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="primary-button" onClick={() => void save()} disabled={busy}>{busy ? "Publishing…" : mode === "create" ? "Publish version 1" : `Publish version ${form!.current_version + 1}`}</button>
      </div>
    </Modal>
  );
}

function VersionsModal({ form, onClose }: { form: AdminConsentForm; onClose: () => void }) {
  const [open, setOpen] = useState<{ version: number; body: string | null } | null>(null);
  const [error, setError] = useState("");
  const view = async (id: string, version: number) => {
    try { const { data } = await request<{ body: string | null }>(`/consent-forms/versions/${id}`); setOpen({ version, body: data.body }); } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <Modal title={`${form.title}: versions`} onClose={onClose} wide>
      <div className="table-scroll">
        <table className="data-table">
          <thead><tr><th>Version</th><th>Status</th><th>Published</th><th>Archived</th><th>Accepted</th><th /></tr></thead>
          <tbody>
            {form.versions.map((v) => (
              <tr key={v.id}>
                <td>Version {v.version}</td>
                <td>{v.version === form.current_version ? <StatusPill value={form.status} labels={{ active: "Active", inactive: "Inactive" }} /> : <StatusPill value="completed" labels={{ completed: "Archived" }} />}</td>
                <td>{formatDate(v.published_at)}</td>
                <td>{v.version === form.current_version ? "—" : formatDate(v.retired_at)}</td>
                <td>{v.accepted}</td>
                <td className="cell-actions"><button type="button" className="secondary-button small" onClick={() => void view(v.id, v.version)}>Read</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <div className="form-message" role="alert">{error}</div>}
      {open && <><h4>Version {open.version} text</h4><div className="consent-body">{open.body}</div></>}
      <div className="modal-actions"><button type="button" className="primary-button" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

export default function ConsentManagement() {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ items?: AdminConsentForm[]; error?: string }>({});
  const [modal, setModal] = useState<{ kind: "create" } | { kind: "version"; form: AdminConsentForm; body: string } | { kind: "versions"; form: AdminConsentForm } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { data } = await request<{ items: AdminConsentForm[] }>("/consent-forms");
        if (!cancelled) setState({ items: data.items });
      } catch (err) {
        if (!cancelled) setState({ error: errorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [version]);
  const reload = () => setVersion((n) => n + 1);
  const newVersion = async (f: AdminConsentForm) => {
    try {
      const cur = f.versions.find((v) => v.version === f.current_version)!;
      const { data } = await request<{ body: string | null }>(`/consent-forms/versions/${cur.id}`);
      setModal({ kind: "version", form: f, body: data.body ?? "" });
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const toggle = async (f: AdminConsentForm) => {
    try { await request(`/consent-forms/${f.code}/${f.status === "active" ? "deactivate" : "activate"}`, { method: "POST" }); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <>
      <div className="dashboard-welcome">
        <div><h1>Consent Management</h1><p>Consent forms are versioned: changing the wording publishes a new version and earlier versions stay on record.</p></div>
        <div className="page-actions"><button type="button" className="primary-button" onClick={() => setModal({ kind: "create" })}>Create consent form</button></div>
      </div>
      {state.error && <div className="form-message" role="alert">{state.error}</div>}
      {!state.items && !state.error && <p className="field-hint" role="status">Loading…</p>}
      {state.items && (
        <section className="dashboard-panel">
          {state.items.length === 0 ? <p className="queue-description">No consent forms yet. Create one to start collecting patient consent.</p> : (
            <ConsentTable items={state.items} onNew={(f) => void newVersion(f)} onView={(f) => setModal({ kind: "versions", form: f })} onToggle={(f) => void toggle(f)} />
          )}
        </section>
      )}
      {modal?.kind === "create" && <FormModal mode="create" onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {modal?.kind === "version" && <FormModal mode="version" form={modal.form} initialBody={modal.body} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {modal?.kind === "versions" && <VersionsModal form={modal.form} onClose={() => setModal(null)} />}
    </>
  );
}
