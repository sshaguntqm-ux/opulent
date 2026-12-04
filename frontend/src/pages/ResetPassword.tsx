
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Activity, LockKeyhole, ArrowLeft, CheckCircle } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { PASSWORD_HINT, matchRule, passwordRule } from "../auth/validation";
import FormField from "../components/FormField";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(
    { password: "", confirmPassword: "" },
    { password: passwordRule, confirmPassword: matchRule("password") },
  );
  const { password } = values;
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (!validateAll()) return;

    if (!token) {
      setMessage("Invalid or missing password reset token.");
      return;
    }

    setMessage("");
    setSubmitting(true);
    try {
      await request("/auth/reset-password", { method: "POST", body: { token, password }, auth: false });
      setSuccess(true);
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
            <LockKeyhole size={65} />
          </div>
          <h1>Secure your healthcare workspace.</h1>
          <p>
            Create a strong password to protect your
            account and healthcare information.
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

          {!success ? (
            <>
              <div className="form-heading">
                <span className="welcome-label">ACCOUNT SECURITY</span>
                <h2>Reset your password</h2>
                <p>
                  Enter your new password below to regain
                  access to your Opulent account.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <FormField
                  id="password"
                  label="New password"
                  icon={LockKeyhole}
                  type="password"
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(v) => setField("password", v)}
                  onBlur={() => blurField("password")}
                  error={errors.password}
                />

                <FormField
                  id="confirmPassword"
                  label="Confirm new password"
                  icon={LockKeyhole}
                  type="password"
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={(v) => setField("confirmPassword", v)}
                  onBlur={() => blurField("confirmPassword")}
                  error={errors.confirmPassword}
                />

                <p className="field-hint">
                  {PASSWORD_HINT}
                </p>

                {message && (
                  <div className="form-message" role="alert">
                    {message}
                  </div>
                )}

                <button type="submit" className="primary-button" disabled={submitting}>
                  {submitting ? "Updating…" : "Update password"}
                </button>
              </form>
            </>
          ) : (
            <div className="success-panel">
              <CheckCircle size={52} />
              <h2>Password updated</h2>
              <p>
                Your password has been updated and all active sessions
                were signed out. Please sign in with your new password.
              </p>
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
