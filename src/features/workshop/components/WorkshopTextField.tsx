"use client";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { WorkshopFormValues } from "@/features/workshop/types";

export type TextName = "code" | "name" | "managerName" | "managerPhone" | "standardLeadDays";

export interface TextOptions {
  required?: boolean;
  className?: string;
  disabled?: boolean;
  /** Đơn vị hiện mờ ở mép phải ô (vd "ngày"). */
  suffix?: string;
  inputMode?: "numeric" | "tel";
  placeholder?: string;
}

/** Một ô chữ của form xưởng: nhãn, lỗi inline, tuỳ chọn đơn vị ở mép phải. */
export function WorkshopTextField({
  form,
  name,
  label,
  required,
  className,
  disabled,
  suffix,
  inputMode,
  placeholder,
}: TextOptions & { form: UseFormReturn<WorkshopFormValues>; name: TextName; label: string }) {
  const id = `workshop-${name}`;
  const error = form.formState.errors[name]?.message;
  const input = (
    <Input
      {...fieldA11y(id, error)}
      autoComplete="off"
      inputMode={inputMode}
      placeholder={placeholder}
      disabled={disabled}
      className={`${FORM_INPUT_CLASS} ${suffix ? "pr-12" : ""} ${className ?? ""}`}
      {...form.register(name)}
    />
  );
  return (
    <FormField id={id} label={label} required={required} error={error}>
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
