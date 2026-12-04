
import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Mail, ArrowLeft, CheckCircle } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { useFormValidation } from "../auth/useFormValidation";
import { emailRule } from "../auth/validation";
import FormField from "../components/FormField";

export default function ForgotPassword() {
  const { values, errors, setField, blurField, validateAll } = useFormValidation({ email: "" }, { email: emailRule });
  const email = values.email;
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (!validateAll()) return;

    setMessage("");
    setSubmitting(true);
    try {
      // The backend always answers the same way, whether or not the email exists.
      await request("/auth/forgot-password", { method: "POST", body: { email: email.trim() }, auth: false });
      setSubmitted(true);
    } catch (err) {
      setMessage(errorMessage(err));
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
            <Mail size={65} />
          </div>
          <h1>Your account access matters.</h1>
          <p>
            Recover access to your healthcare workspace
            through a secure password recovery process.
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

          {!submitted ? (
            <>
              <div className="form-heading">
                <span className="welcome-label">ACCOUNT RECOVERY</span>
                <h2>Forgot your password?</h2>
                <p>
                  No worries. Enter your registered email address
                  and we'll guide you through resetting your password.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <FormField
                  id="email"
                  label="Registered email address"
                  icon={Mail}
                  type="email"
                  placeholder="name@clinic.com"
                  autoComplete="email"
                  value={email}
                  onChange={(v) => setField("email", v)}
                  onBlur={() => blurField("email")}
                  error={errors.email}
                />

                {message && (
                  <div className="form-message" role="alert">
                    {message}
                  </div>
                )}

                <button type="submit" className="primary-button" disabled={submitting}>
                  {submitting ? "Sending…" : "Send password reset link"}
                </button>
              </form>
            </>
          ) : (
            <div className="success-panel">
              <CheckCircle size={52} />
              <h2>Check your email</h2>
              <p>
                If an account exists for <strong>{email}</strong>,
                password reset instructions will be sent to that address.
              </p>
              <button
                className="primary-button"
                onClick={() => setSubmitted(false)}
              >
                Try another email
              </button>
            </div>
          )}

          <div className="auth-bottom-text">
            <Link to="/login">
              <ArrowLeft size={14} /> Back to sign in
            </Link>
          </div>

          <div className="security-note">
            Password recovery for your Opulent account.
          </div>
        </div>
      </div>
    </div>
  );
}
