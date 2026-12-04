import { ApiError } from "../api/client";
import { INVALID_EMAIL, INVALID_PHONE, REQUIRED } from "./validation";

/** Turns a raw backend validation string into a friendly sentence. */
export function friendlyServerMessage(message: string): string {
  if (/should not be empty/.test(message)) return REQUIRED;
  if (/must be an email/.test(message)) return INVALID_EMAIL;
  if (/phone must be a valid phone number/.test(message)) return INVALID_PHONE;
  const sentence = message.charAt(0).toUpperCase() + message.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

/**
 * Maps backend field errors ({ given_name: "…" }) onto form field ids
 * ({ givenName: "…" }). Unknown keys are ignored (they surface as the form-level message).
 */
export function serverFieldErrors<F extends string>(err: unknown, map: Record<string, F>): Partial<Record<F, string>> {
  const out: Partial<Record<F, string>> = {};
  if (!(err instanceof ApiError)) return out;

  // A missing field yields several messages ("…must be shorter than…", "…should not be
  // empty"); group them per field and prefer the one that tells the user what to do.
  const grouped: Record<string, string[]> = {};
  for (const message of err.errors) {
    const words = message.split(" ");
    const key = words[0] === "property" ? words[1] : words[0];
    if (key) (grouped[key] ??= []).push(message);
  }
  for (const [key, messages] of Object.entries(grouped)) {
    const field = map[key];
    if (!field) continue;
    const chosen =
      messages.find((m) => /should not be empty/.test(m)) ??
      messages.find((m) => /must be an email|valid phone number/.test(m)) ??
      messages.find((m) => !/must be shorter than/.test(m)) ??
      messages[0];
    out[field] = friendlyServerMessage(chosen);
  }
  return out;
}

/** Duplicate-email style conflicts: the backend's own message belongs under the email field. */
export function isConflict(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status === 409;
}
