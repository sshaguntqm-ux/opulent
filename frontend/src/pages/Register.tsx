
import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, UserPlus, Building2, Mail, Phone, CheckCircle } from "lucide-react";
import { errorMessage, request } from "../api/client";
import { isConflict, serverFieldErrors } from "../auth/serverErrors";
import { useFormValidation } from "../auth/useFormValidation";
import { emailRule, phoneRule, textRule } from "../auth/validation";
import FormField from "../components/FormField";

/**
 * Regular registration. Whoever registers becomes the Admin of their own new clinic:
 * there is no role choice (the backend would reject one), and no way to create a Super
 * Admin from here. The user sets their password through the emailed link.
 */
export default function Register() {
  const { values, errors, setField, blurField, validateAll, applyServerErrors } = useFormValidation(
    { clinicName: "", givenName: "", familyName: "", email: "", phone: "" },
    {
      clinicName: textRule(200),
      givenName: textRule(100),
      familyName: textRule(100),
      email: emailRule,
      phone: phoneRule,
    },
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (!validateAll()) return;

    setMessage("");
    setSubmitting(true);
    try {
      await request("/auth/register", {
        method: "POST",
        auth: false,
        body: {
          clinic_name: values.clinicName.trim(),
          given_name: values.givenName.trim(),
          family_name: values.familyName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
        },
      });
      setDone(true);
    } catch (err) {
      const fields = serverFieldErrors(err, {
        clinic_name: "clinicName",
        given_name: "givenName",
        family_name: "familyName",
        email: "email",
        phone: "phone",
      });
      if (isConflict(err)) fields.email = err.message;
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

          {!done ? (
            <>
              <div className="form-heading">
                <span className="welcome-label">GET STARTED</span>
                <h2>Create your account</h2>
                <p>Enter your clinic and administrator details below.</p>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <h3 className="form-section-title">
                  <Building2 size={18} /> Clinic information
                </h3>

                <FormField
                  id="clinicName"
                  label="Clinic / Organisation name"
                  icon={Building2}
                  placeholder="Enter clinic name"
                  autoComplete="organization"
                  value={values.clinicName}
                  onChange={(v) => setField("clinicName", v)}
                  onBlur={() => blurField("clinicName")}
                  error={errors.clinicName}
                />

                <h3 className="form-section-title">
                  <UserPlus size={18} /> Administrator information
                </h3>

                <FormField
                  id="givenName"
                  label="First name"
                  icon={UserPlus}
                  placeholder="Enter your first name"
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
                  placeholder="Enter your last name"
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
                  id="phone"
                  label="Phone number"
                  icon={Phone}
                  type="tel"
                  placeholder="Enter phone number"
                  autoComplete="tel"
                  value={values.phone}
                  onChange={(v) => setField("phone", v)}
                  onBlur={() => blurField("phone")}
                  error={errors.phone}
                />

                <p className="field-hint">
                  We will email you a secure link to verify your address
                  and set your password.
                </p>

                {message && (
                  <div className="form-message" role="alert">
                    {message}
                  </div>
                )}

                <button type="submit" className="primary-button" disabled={submitting}>
                  {submitting ? "Creating account…" : "Create account"}
                </button>
              </form>
            </>
          ) : (
            <div className="success-panel">
              <CheckCircle size={52} />
              <h2>Check your email</h2>
              <p>
                We sent a link to <strong>{values.email.trim()}</strong>.
                Open it to set your password and activate your account.
              </p>
              <Link to="/login" className="primary-button button-link">
                Go to login
              </Link>
            </div>
          )}

          <div className="auth-bottom-text">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
