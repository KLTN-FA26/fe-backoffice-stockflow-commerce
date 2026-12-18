"use client";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { ProducerFormValues } from "@/features/producer/types";

export type TextName =
  "code" | "name" | "address" | "email" | "contactName" | "contactPhone" | "standardLeadDays";

export interface TextOptions {
  required?: boolean;
  hint?: string;
  className?: string;
  disabled?: boolean;
  /** Đơn vị hiện mờ ở mép phải ô (vd "ngày"). */
  suffix?: string;
  inputMode?: "numeric" | "email" | "tel";
  placeholder?: string;
}

/** Một ô chữ của form đơn vị sản xuất: nhãn, gợi ý, lỗi inline, tuỳ chọn đơn vị ở mép phải. */
export function ProducerTextField({
  form,
  name,
  label,
  required,
  hint,
  className,
  disabled,
  suffix,
  inputMode,
  placeholder,
}: TextOptions & { form: UseFormReturn<ProducerFormValues>; name: TextName; label: string }) {
  const id = `producer-${name}`;
  const error = form.formState.errors[name]?.message;
  const input = (
    <Input
      {...fieldA11y(id, error, Boolean(hint))}
      autoComplete="off"
      inputMode={inputMode}
      placeholder={placeholder}
      disabled={disabled}
      className={`${FORM_INPUT_CLASS} ${suffix ? "pr-12" : ""} ${className ?? ""}`}
      {...form.register(name)}
    />
  );
  return (
    <FormField id={id} label={label} required={required} hint={hint} error={error}>
      {suffix ? (
        <div className="relative">
          {input}
          <span
            aria-hidden
            className="text-ink-tertiary pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
          >
            {suffix}
          </span>
        </div>
      ) : (
        input
      )}
    </FormField>
  );
}
