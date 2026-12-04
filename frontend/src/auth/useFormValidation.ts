import { useState } from "react";
import type { Validator } from "./validation";

type Rules<V> = { [K in keyof V]?: Validator<V> };
type Messages<V> = { [K in keyof V]?: string };

/**
 * Custom (non-browser) form validation.
 *  - validateAll(): on submit, validates every field, shows each message under its field
 *    and focuses the first invalid one.
 *  - a field is re-checked on blur, and on every change once it has been checked, so a
 *    message disappears as soon as the value becomes valid (and fields that depend on it,
 *    like confirm-password, stay in sync).
 *  - applyServerErrors(): shows backend messages under their fields; they clear when the
 *    user edits that field.
 * Each field's input id must equal its key in `values`.
 */
export function useFormValidation<V extends Record<string, string>>(initial: V | (() => V), rules: Rules<V>) {
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<Messages<V>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof V, boolean>>>({});

  const check = (name: keyof V, vals: V): string | null => rules[name]?.(vals[name], vals) ?? null;

  const focusFirst = (names: (keyof V)[]) => {
    const first = names[0];
    if (first) document.getElementById(String(first))?.focus();
  };

  const setField = (name: keyof V, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    setErrors((prev) => {
      const out = { ...prev };
      for (const key of Object.keys(next) as (keyof V)[]) {
        // the edited field is re-checked if it was already checked or carries a message
        if (touched[key] || (key === name && prev[key])) {
          const msg = check(key, next);
          if (msg) out[key] = msg;
          else delete out[key];
        }
      }
      return out;
    });
  };

  const blurField = (name: keyof V) => {
    setTouched((t) => ({ ...t, [name]: true }));
    const msg = check(name, values);
    setErrors((prev) => {
      const out = { ...prev };
      if (msg) out[name] = msg;
      else delete out[name];
      return out;
    });
  };

  const validateAll = (): boolean => {
    const names = Object.keys(rules) as (keyof V)[];
    const out: Messages<V> = {};
    for (const name of names) {
      const msg = check(name, values);
      if (msg) out[name] = msg;
    }
    setErrors(out);
    setTouched(Object.fromEntries(names.map((n) => [n, true])) as Partial<Record<keyof V, boolean>>);
    const invalid = names.filter((n) => out[n]);
    focusFirst(invalid);
    return invalid.length === 0;
  };

  const applyServerErrors = (messages: Messages<V>) => {
    const names = Object.keys(messages) as (keyof V)[];
    if (!names.length) return;
    setErrors((prev) => ({ ...prev, ...messages }));
    setTouched((t) => ({ ...t, ...Object.fromEntries(names.map((n) => [n, true])) }));
    focusFirst(names);
  };

  return { values, errors, setField, blurField, validateAll, applyServerErrors };
}
