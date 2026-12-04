import { useState, type ReactNode } from "react";
import { errorMessage } from "../api/client";
import FormTextArea from "./FormTextArea";
import Modal from "./Modal";

interface Props {
  title: string;
  intro?: ReactNode;
  label?: string;
  submitLabel: string;
  danger?: boolean;
  minLength?: number;
  /** extra fields rendered above the reason */
  children?: ReactNode;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}

/** One dialog for every action that needs a recorded reason (quarantine, recall, reversal, correction, cancel …). */
export default function ReasonModal({ title, intro, label = "Reason (required)", submitLabel, danger, minLength = 5, children, onSubmit, onClose }: Props) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (reason.trim().length < minLength) { setError(`Please enter a reason of at least ${minLength} characters.`); return; }
    setBusy(true); setMessage("");
    try { await onSubmit(reason.trim()); } catch (err) { setMessage(errorMessage(err)); setBusy(false); }
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {intro && <p>{intro}</p>}
        {children}
        <FormTextArea id="reason" label={label} rows={4} value={reason} onChange={(v) => { setReason(v); if (error) setError(""); }} error={error} />
        {message && <div className="form-message" role="alert">{message}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={`primary-button${danger ? " danger-button" : ""}`} disabled={busy}>{busy ? "Working…" : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
