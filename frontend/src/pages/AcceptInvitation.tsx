
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Activity, LockKeyhole, ArrowLeft, CheckCircle, MailCheck } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { PASSWORD_HINT, matchRule, passwordRule } from "../auth/validation";
import FormField from "../components/FormField";

const NEXT_STEP_TEXT: Record<string, string> = {
  dashboard: "Sign in to open your dashboard.",
  professional_profile: "Sign in to complete your professional profile. Your clinical access starts after the Super Admin verifies it.",
  patient_onboarding: "Sign in to complete your medical information.",
};

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(
    { password: "", confirmPassword: "" },
    { password: passwordRule, confirmPassword: matchRule("password") },
  );
  const { password } = values;
  const [message, setMessage] = useState("");
  const [nextStep, setNextStep] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (!validateAll()) return;
    if (!token) {
      setMessage("Invalid or missing invitation link.");
      return;
    }

    setMessage("");
    setSubmitting(true);
    try {
      const { data } = await request<{ next_step: string }>("/auth/accept-invitation", {
        method: "POST",
        body: { token, password },
        auth: false,
      });
      setNextStep(data.next_step);
    } catch (err) {
      const fields = serverFieldErrors(err, { password: "password" });
      if (Object.keys(fields).length) applyServerErrors(fields);
      else setMessage(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-brand-panel">
        <div className="brand-logo">
          <div className="brand-icon"><Activity size={26} /></div>
          <span>Opulent</span>
        </div>

        <div className="brand-content">
          <div className="brand-symbol">
            <MailCheck size={65} />
          </div>
          <h1>Welcome to Opulent.</h1>
          <p>
            You have been invited to join a healthcare workspace.
            Create a password to activate your account.
          </p>
        </div>

        <div className="brand-footer">
          Healthcare management made simple.
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-form-wrapper">
          <div className="mobile-logo">
            <Activity size={25} />
            <span>Opulent</span>
          </div>

          {!nextStep ? (
            <>
              <div className="form-heading">
                <span className="welcome-label">ACCOUNT ACTIVATION</span>
                <h2>Create your password</h2>
                <p>
                  Choose a password to activate your account. This
                  invitation link can only be used once.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <FormField
                  id="password"
                  label="New password"
                  icon={LockKeyhole}
                  type="password"
                  placeholder="Enter a password"
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(v) => setField("password", v)}
                  onBlur={() => blurField("password")}
                  error={errors.password}
                />

                <FormField
                  id="confirmPassword"
                  label="Confirm password"
                  icon={LockKeyhole}
                  type="password"
                  placeholder="Confirm password"
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={(v) => setField("confirmPassword", v)}
                  onBlur={() => blurField("confirmPassword")}
                  error={errors.confirmPassword}
                />

                <p className="field-hint">{PASSWORD_HINT}</p>

                {!token && (
                  <div className="form-message" role="alert">
                    This invitation link is missing its token. Please use the link from your email.
                  </div>
                )}

                {message && (
                  <div className="form-message" role="alert">
                    {message}
                  </div>
                )}

                <button type="submit" className="primary-button" disabled={submitting || !token}>
                  {submitting ? "Activating…" : "Activate my account"}
                </button>
              </form>
            </>
          ) : (
            <div className="success-panel">
              <CheckCircle size={52} />
              <h2>Account activated</h2>
              <p>{NEXT_STEP_TEXT[nextStep] ?? "You can now sign in."}</p>
              <Link to="/login" className="primary-button button-link">
                Go to login
              </Link>
            </div>
          )}

          <div className="auth-bottom-text">
            <Link to="/login">
              <ArrowLeft size={14} /> Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
