import { cn } from "cn";

import type { ReactNode } from "react";

/** Class ô nhập chuẩn (mẫu `supplier-form/fields.tsx`): viền token, focus theo brand của mode. Chữ 14px (G1). */
export const FORM_INPUT_CLASS =
  "border-border-default bg-bg-surface text-ink-primary placeholder:text-ink-tertiary focus-visible:border-brand focus-visible:ring-brand/20 h-9 rounded-(--field-radius) text-sm shadow-none";

/**
 * Cỡ chữ vùng nội dung (GIAO-DIEN G1, 03/12/2026): ba cỡ — nhãn 13px đậm vừa màu chữ chính, ô nhập / giá trị 14px, gợi ý
 * 12px `ink-secondary`. Nhãn 12px xám chồng lên gợi ý 12px nhạt hơn làm form "mờ"; độ tương phản không phải nguyên nhân.
 */
export const FIELD_LABEL_CLASS = "text-ink-secondary text-[0.8125rem] font-medium";
export const FIELD_HINT_CLASS = "text-ink-secondary text-xs";

/** Props a11y cho input: id khớp label, aria-invalid + aria-describedby trỏ tới dòng lỗi / gợi ý. */
export function fieldA11y(id: string, error?: string, hint?: boolean) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  };
}

/** The red star of a required field, read out as "(bắt buộc)"; the caller leaves a space before it. */
export function RequiredMark() {
  return (
    <>
      <span className="text-danger" aria-hidden="true">
        *
      </span>
      <span className="sr-only">(bắt buộc)</span>
    </>
  );
}

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  className?: string;
  /** The place around the field already shows its name (a filter group, a column filter): keep it for screen readers. */
  labelHidden?: boolean;
  /** Input đã gắn `fieldA11y(id, error, !!hint)`. */
  children: ReactNode;
}

/** Một trường form: nhãn, ô nhập, gợi ý, lỗi inline (không alert). */
export function FormField({
  id,
  label,
  required,
  error,
  hint,
  className,
  labelHidden,
  children,
}: FormFieldProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1",
        // A date field that shows why its typed text was not taken says it better than "Chọn ngày": one line, not two.
        "[&:has([data-date-reason])>[data-field-error]]:hidden",
        className,
      )}
    >
      <label htmlFor={id} className={labelHidden ? "sr-only" : FIELD_LABEL_CLASS}>
        {label} {required && <RequiredMark />}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className={FIELD_HINT_CLASS}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} data-field-error className="text-danger text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
