import { useState } from "react";
import { errorMessage, request } from "../api/client";
import { reasonRule } from "../auth/validation";
import FormTextArea from "../components/FormTextArea";
import Modal from "../components/Modal";
import { useToast } from "../components/toast-context";

import type { ProfDecision } from "./actions";

interface Props {
  kind: ProfDecision;
  profileId: string;
  name: string;
  onClose: () => void;
  onDone: () => void;
  /** Super Admin decides through /platform, a clinic Admin through /admin (own clinic, accept/reject only). */
  scope?: "platform" | "admin";
}

const TITLE: Record<ProfDecision, string> = {
  approve: "Verify Professional Profile",
  reject: "Reject Professional Profile",
  suspend: "Suspend Professional Account",
  reactivate: "Reactivate Professional Account",
};

const DONE: Record<ProfDecision, string> = {
  approve: "Profile verified. The professional has been notified.",
  reject: "Profile rejected. The professional has been notified.",
  suspend: "Account suspended. The professional has been notified.",
  reactivate: "Account reactivated. The professional has been notified.",
};

/** Accept = confirmation. Reject / Suspend = mandatory reason (emailed to the professional). */
export default function ProfDecisionModal({ kind, profileId, name, onClose, onDone, scope = "platform" }: Props) {
  const toast = useToast();
  const needsReason = kind === "reject" || kind === "suspend";
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (v: string) => {
    setReason(v);
    if (fieldError) setFieldError(reasonRule(v, {}) ?? "");
  };

  const submit = async () => {
    if (busy) return;
    if (needsReason) {
      const problem = reasonRule(reason, {});
      if (problem) { setFieldError(problem); return; }
    }
    setBusy(true);
    setFormError("");
    try {
      await request(`/${scope === "admin" ? "admin" : "platform"}/professionals/${profileId}/${kind}`, { method: "POST", body: needsReason ? { reason: reason.trim() } : undefined });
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
        {kind === "approve" && <p>Verify <strong>{name}</strong>&apos;s professional profile? They will be emailed and gain access to the features permitted for their role, subject to their clinic&apos;s approval.</p>}
        {kind === "reactivate" && <p>Reactivate <strong>{name}</strong>&apos;s account? Their access follows their verification status and their clinic&apos;s approval status.</p>}
        {needsReason && (
          <>
            <p>
              {kind === "reject"
                ? <>Explain why <strong>{name}</strong>&apos;s profile cannot be verified. The reason is emailed to them so they can correct and resubmit.</>
                : <>Explain why <strong>{name}</strong>&apos;s account is being suspended. They lose clinical access and the reason is emailed to them.</>}
            </p>
            <FormTextArea
              id="reason"
              label={kind === "reject" ? "Rejection Reason" : "Suspension Reason"}
              value={reason}
              onChange={change}
              onBlur={() => setFieldError(reasonRule(reason, {}) ?? "")}
              error={fieldError}
              rows={5}
            />
          </>
        )}
        {formError && <div className="form-message" role="alert">{formError}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className={`primary-button${needsReason ? " danger-button" : ""}`} disabled={busy}>
            {busy ? "Working…" : needsReason ? "Submit" : "Confirm"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
