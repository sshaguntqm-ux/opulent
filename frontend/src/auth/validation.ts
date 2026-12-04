/** Client-side checks that mirror the backend DTO rules (the backend remains the authority). */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

export const REQUIRED = "This field is required.";
export const INVALID_EMAIL = "Please enter a valid email address.";
export const INVALID_PHONE = "Please enter a valid phone number (7–20 digits, may start with +).";
export const PASSWORDS_DIFFER = "Passwords do not match.";

export const PASSWORD_HINT =
  "Use at least 12 characters, including an uppercase letter, a lowercase letter and a number.";

/** Same rules as the backend: 12–72 bytes, with upper-case, lower-case and a digit. */
export function passwordProblem(password: string): string | null {
  if (password.length < 12) return "Password must contain at least 12 characters.";
  if (new TextEncoder().encode(password).length > 72) return "Password is too long (maximum 72 bytes).";
  if (!/[a-z]/.test(password)) return "Password must contain a lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Password must contain an uppercase letter.";
  if (!/[0-9]/.test(password)) return "Password must contain a number.";
  return null;
}

// ---- field validators: (value, allValues) => message | null -------------------

export type Validator<V> = (value: string, values: V) => string | null;

export const requiredRule: Validator<unknown> = (v) => (v.trim() ? null : REQUIRED);

export const emailRule: Validator<unknown> = (v) => {
  const t = v.trim();
  if (!t) return REQUIRED;
  if (t.length > 254 || !EMAIL_RE.test(t)) return INVALID_EMAIL;
  return null;
};

export const phoneRule: Validator<unknown> = (v) => {
  const t = v.trim();
  if (!t) return REQUIRED;
  return PHONE_RE.test(t) ? null : INVALID_PHONE;
};

export function textRule(max: number): Validator<unknown> {
  return (v) => {
    const t = v.trim();
    if (!t) return REQUIRED;
    return t.length > max ? `Please use ${max} characters or fewer.` : null;
  };
}

export const passwordRule: Validator<unknown> = (v) => (v ? passwordProblem(v) : REQUIRED);

/** Confirm-password field: must be present and equal to another field. */
export function matchRule<V extends Record<string, string>>(other: keyof V): Validator<V> {
  return (v, values) => {
    if (!v) return REQUIRED;
    return v === values[other] ? null : PASSWORDS_DIFFER;
  };
}

// ---- clinic registration rules (mirror the backend DTO) ---------------------------------

/** Makes a rule optional: an empty value is fine, anything entered must pass. */
export function optionalRule<V>(rule: Validator<V>): Validator<V> {
  return (v, all) => (v.trim() ? rule(v, all) : null);
}

export function maxLengthRule(max: number): Validator<unknown> {
  return (v) => (v.trim().length > max ? `Please use ${max} characters or fewer.` : null);
}

export const countryCodeRule: Validator<unknown> = (v) => {
  const t = v.trim();
  if (!t) return REQUIRED;
  return /^[A-Za-z]{2}$/.test(t) ? null : "Use a 2-letter country code, for example GB or IN.";
};

export const urlRule: Validator<unknown> = (v) =>
  /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i.test(v.trim()) ? null : "Enter a full web address starting with http:// or https://.";

export const yearRule: Validator<unknown> = (v) => {
  const n = Number(v);
  const max = new Date().getFullYear();
  return Number.isInteger(n) && n >= 1800 && n <= max ? null : `Enter a year between 1800 and ${max}.`;
};

export const countRule: Validator<unknown> = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 100000 ? null : "Enter a whole number (0 or more).";
};

/** Reason for rejecting / suspending: mandatory, same minimum as the backend. */
export const reasonRule: Validator<unknown> = (v) => {
  const t = v.trim();
  if (!t) return REQUIRED;
  if (t.length < 10) return "Please give a reason of at least 10 characters.";
  return t.length > 1000 ? "Please use 1000 characters or fewer." : null;
};
