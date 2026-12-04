import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface Props {
  /** Also used as the input's id and name, and as the key in the form's values. */
  id: string;
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  /** Rendered on the label row, e.g. the "Forgot password?" link. */
  labelAside?: ReactNode;
  /** Rendered inside the input box after the input, e.g. the show/hide-password button. */
  trailing?: ReactNode;
  disabled?: boolean;
}

/** The existing field markup (form-group / input-wrapper) plus an inline error state. */
export default function FormField({
  id, label, icon: Icon, value, onChange, onBlur, error, type = "text", placeholder, autoComplete, labelAside, trailing, disabled,
}: Props) {
  return (
    <div className="form-group">
      {labelAside ? (
        <div className="label-row">
          <label htmlFor={id}>{label}</label>
          {labelAside}
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}

      <div className={`input-wrapper${error ? " invalid" : ""}`}>
        <Icon size={19} />
        <input
          id={id}
          name={id}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {trailing}
      </div>

      {error && (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
