import { useState } from "react";
import { errorMessage, request } from "../api/client";
import { reasonRule } from "../auth/validation";
import FormTextArea from "../components/FormTextArea";
import Modal from "../components/Modal";
import { useToast } from "../components/toast-context";
import type { Decision } from "./types";

interface Props {
  kind: Decision;
  clinicId: string;
  clinicName: string;
  onClose: () => void;
  /** Called after the decision was saved, so the caller can refresh. */
  onDone: () => void;
}

const TITLE: Record<Decision, string> = {
  approve: "Approve Clinic Registration",
  reject: "Reject Clinic Registration",
  suspend: "Suspend Clinic",
  reactivate: "Reactivate Clinic",
};

const DONE: Record<Decision, string> = {
  approve: "Clinic approved. The organization has been notified.",
  reject: "Clinic registration rejected. The organization has been notified.",
  suspend: "Clinic suspended. The organization has been notified.",
  reactivate: "Clinic reactivated. The organization has been notified.",
};

/** Approve = confirmation. Reject / Suspend = mandatory reason (emailed to the organization). */
export default function DecisionModal({ kind, clinicId, clinicName, onClose, onDone }: Props) {
  const toast = useToast();
  const needsReason = kind === "reject" || kind === "suspend";
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (v: string) => {
    setReason(v);
    // clear the message as soon as the value becomes valid
    if (fieldError) setFieldError(needsReason ? (reasonRule(v, {}) ?? "") : "");
  };

  const submit = async () => {
    if (busy) return;
    if (needsReason) {
      const problem = reasonRule(reason, {});
      if (problem) {
        setFieldError(problem);
        return;
      }
    }
    setBusy(true);
    setFormError("");
    try {
      const body = needsReason ? { reason: reason.trim() } : kind === "reactivate" && reason.trim() ? { note: reason.trim() } : undefined;
      await request(`/platform/clinics/${clinicId}/${kind}`, { method: "POST", body });
      toast.success(DONE[kind]);
      onDone();
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={TITLE[kind]} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {kind === "approve" && (
          <p>
            Are you sure you want to approve <strong>{clinicName}</strong>? Its Admin will be able to use the Admin Dashboard, and an
            approval email will be sent to the organization&apos;s registered email address.
          </p>
        )}
        {needsReason && (
          <>
            <p>
              {kind === "reject"
                ? <>Explain why <strong>{clinicName}</strong>&apos;s application is rejected. The reason is emailed to the organization so they can correct and resubmit.</>
                : <>Explain why <strong>{clinicName}</strong> is being suspended. The Admin loses access to the dashboard and the reason is emailed to the organization.</>}
            </p>
            <FormTextArea
              id="reason"
              label={kind === "reject" ? "Reason for Rejection" : "Reason for Suspension"}
              value={reason}
              onChange={change}
              onBlur={() => setFieldError(reasonRule(reason, {}) ?? "")}
              error={fieldError}
              rows={5}
            />
          </>
        )}
        {kind === "reactivate" && (
          <>
            <p>Reactivate <strong>{clinicName}</strong>? Its Admin regains access to the Admin Dashboard and the organization is notified.</p>
            <FormTextArea id="note" label="Note (optional)" value={reason} onChange={change} rows={3} />
          </>
        )}
        {formError && <div className="form-message" role="alert">{formError}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={`primary-button${needsReason ? " danger-button" : ""}`} disabled={busy}>
            {busy ? "Working…" : kind === "approve" || kind === "reactivate" ? "Confirm" : "Submit"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
