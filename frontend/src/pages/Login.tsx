
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  HeartPulse,
} from "lucide-react";
import { errorMessage } from "../api/client";
import { useAuth } from "../auth/auth-context";
import { homePathFor } from "../auth/roles";
import { useFormValidation } from "../auth/useFormValidation";
import { emailRule, requiredRule } from "../auth/validation";
import FormField from "../components/FormField";

const REMEMBERED_EMAIL_KEY = "opulent.remembered_email";

function readRememberedEmail(): string {
  try {
    return localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  // "Remember me" only remembers the email address (never a token or password).
  const { values, errors, setField, blurField, validateAll } = useFormValidation(
    () => ({ email: readRememberedEmail(), password: "" }),
    { email: emailRule, password: requiredRule },
  );
  const { email, password } = values;
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => readRememberedEmail() !== "");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (!validateAll()) return;

    setMessage("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      try {
        if (rememberMe) localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
        else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      } catch {
        /* storage unavailable */
      }
      // The destination comes from the backend session (role + onboarding state).
      const from = (location.state as { from?: string } | null)?.from;
      navigate(user.next_step === "dashboard" && from ? from : homePathFor(user), { replace: true });
    } catch (err) {
      setMessage(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-container">

      {/* Left branding section */}
      <div className="auth-brand-panel">

        <div className="brand-logo">
          <div className="brand-icon">
            <Activity size={26} />
          </div>
          <span>Opulent</span>
        </div>

        <div className="brand-content">
          <div className="brand-symbol">
            <HeartPulse size={65} />
          </div>

          <h1>Better care starts with better records.</h1>

          <p>
            A simple and secure workspace for healthcare
            professionals to manage patient care,
            prescriptions and medication records.
          </p>
        </div>

        <div className="brand-footer">
          Healthcare management made simple.
        </div>

      </div>

      {/* Right login form */}
      <div className="auth-form-panel">

        <div className="auth-form-wrapper">

          <div className="mobile-logo">
            <Activity size={25} />
            <span>Opulent</span>
          </div>

          <div className="form-heading">
            <span className="welcome-label">WELCOME BACK</span>

            <h2>Sign in to your account</h2>

            <p>
              Enter your credentials to access your workspace.
            </p>
          </div>

          <form onSubmit={handleLogin} noValidate>

            <FormField
              id="email"
              label="Email address"
              icon={Mail}
              type="email"
              placeholder="name@clinic.com"
              autoComplete="email"
              value={email}
              onChange={(v) => setField("email", v)}
              onBlur={() => blurField("email")}
              error={errors.email}
            />

            <FormField
              id="password"
              label="Password"
              icon={LockKeyhole}
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(v) => setField("password", v)}
              onBlur={() => blurField("password")}
              error={errors.password}
              labelAside={<Link to="/forgot-password">Forgot password?</Link>}
              trailing={
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              }
            />

            <label className="remember-option">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />

              <span>Remember me</span>
            </label>

            {message && (
              <div className="form-message" role="alert">
                {message}
              </div>
            )}

            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in to your account"}
            </button>

          </form>

          <div className="auth-bottom-text">
            Don't have an account?{" "}
            <Link to="/register">Registration</Link>
          </div>

          <div className="security-note">
            <LockKeyhole size={15} />
            Your healthcare workspace is protected.
          </div>

        </div>

      </div>

    </div>
  );
}
