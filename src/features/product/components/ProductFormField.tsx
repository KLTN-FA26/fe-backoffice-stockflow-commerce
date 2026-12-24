import type { ReactNode } from "react";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

export function ProductFormField({
  children,
  error,
  hint,
  htmlFor,
  label,
  required,
}: {
  children: ReactNode;
  error?: string;
  hint?: string;
  htmlFor?: string;
  label: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={`${FIELD_LABEL_CLASS} mb-1 block`}>
        {label} {required && <span className="text-danger">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-ink-tertiary mt-1 text-xs">{hint}</p>}
      {error && (
        <p className="text-danger mt-1 text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
