
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, UserPlus, KeyRound, Mail, LockKeyhole } from "lucide-react";
import { ApiError, errorMessage, request } from "../api/client";
import { isConflict, serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { PASSWORD_HINT, emailRule, matchRule, passwordRule, requiredRule, textRule } from "../auth/validation";
import FormField from "../components/FormField";
import { useToast } from "../components/toast-context";

/**
 * One-time Super Admin setup (reachable only at /initial-setup, not linked from the
 * login or registration pages). The backend accepts it only while no Super Admin
 * exists and only with the server's INITIAL_SETUP_SECRET.
 */
export default function InitialSetup() {
  const navigate = useNavigate();
  const toast = useToast();

  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(
    { setupSecret: "", givenName: "", familyName: "", email: "", password: "", confirmPassword: "" },
    {
      setupSecret: requiredRule,
      givenName: textRule(100),
      familyName: textRule(100),
      email: emailRule,
      password: passwordRule,
      confirmPassword: matchRule("password"),
    },
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (!validateAll()) return;

    setMessage("");
    setSubmitting(true);
    try {
      await request("/auth/bootstrap-super-admin", {
        method: "POST",
        auth: false,
        headers: { "X-Setup-Secret": values.setupSecret },
        body: {
          given_name: values.givenName.trim(),
          family_name: values.familyName.trim(),
          email: values.email.trim(),
          password: values.password,
        },
      });
      toast.success("Super Admin account created. You can now sign in.");
      navigate("/login", { replace: true });
    } catch (err) {
      const fields = serverFieldErrors(err, {
        given_name: "givenName",
        family_name: "familyName",
        email: "email",
        password: "password",
      });
      if (isConflict(err)) fields.email = err.message;
      if (Object.keys(fields).length) {
        applyServerErrors(fields);
      } else {
        setMessage(
          err instanceof ApiError && err.status === 403
            ? "Initial setup is not available: the setup secret is incorrect or a Super Admin already exists."
            : errorMessage(err),
        );
      }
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
            <UserPlus size={65} />
          </div>
          <h1>Start your healthcare journey with Opulent.</h1>
          <p>
            Bring your clinic, healthcare professionals and
            medication management workflows together in one place.
          </p>
        </div>

        <div className="brand-footer">
          Healthcare management made simple.
        </div>
      </div>

      <div className="auth-form-panel register-panel">
        <div className="auth-form-wrapper register-wrapper">
          <div className="mobile-logo">
            <Activity size={25} />
            <span>Opulent</span>
          </div>

          <div className="form-heading">
            <span className="welcome-label">INITIAL SETUP</span>
            <h2>Create the Super Admin account</h2>
            <p>
              One-time platform setup. Only the first Super Admin can
              be created here.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <h3 className="form-section-title">
              <KeyRound size={18} /> Setup authorisation
            </h3>

            <FormField
              id="setupSecret"
              label="Setup secret"
              icon={KeyRound}
              type="password"
              placeholder="Provided by your system administrator"
              autoComplete="off"
              value={values.setupSecret}
              onChange={(v) => setField("setupSecret", v)}
              onBlur={() => blurField("setupSecret")}
              error={errors.setupSecret}
            />

            <h3 className="form-section-title">
              <UserPlus size={18} /> Administrator details
            </h3>

            <FormField
              id="givenName"
              label="First name"
              icon={UserPlus}
              placeholder="Enter first name"
              autoComplete="given-name"
              value={values.givenName}
              onChange={(v) => setField("givenName", v)}
              onBlur={() => blurField("givenName")}
              error={errors.givenName}
            />

            <FormField
              id="familyName"
              label="Last name"
              icon={UserPlus}
              placeholder="Enter last name"
              autoComplete="family-name"
              value={values.familyName}
              onChange={(v) => setField("familyName", v)}
              onBlur={() => blurField("familyName")}
              error={errors.familyName}
            />

            <h3 className="form-section-title">
              <Mail size={18} /> Account information
            </h3>

            <FormField
              id="email"
              label="Email address"
              icon={Mail}
              type="email"
              placeholder="name@clinic.com"
              autoComplete="email"
              value={values.email}
              onChange={(v) => setField("email", v)}
              onBlur={() => blurField("email")}
              error={errors.email}
            />

            <FormField
              id="password"
              label="Password"
              icon={LockKeyhole}
              type="password"
              placeholder="Minimum 12 characters"
              autoComplete="new-password"
              value={values.password}
              onChange={(v) => setField("password", v)}
              onBlur={() => blurField("password")}
              error={errors.password}
            />
            <small className="field-hint">{PASSWORD_HINT}</small>

            <FormField
              id="confirmPassword"
              label="Confirm password"
              icon={LockKeyhole}
              type="password"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={(v) => setField("confirmPassword", v)}
              onBlur={() => blurField("confirmPassword")}
              error={errors.confirmPassword}
            />

            {message && (
              <div className="form-message" role="alert">
                {message}
              </div>
            )}

            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Creating account…" : "Create Super Admin account"}
            </button>
          </form>

          <div className="auth-bottom-text">
            Already set up? <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
