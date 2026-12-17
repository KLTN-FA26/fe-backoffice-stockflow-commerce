"use client";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";
import { Input } from "@/components/ui/input";

import type { UseFormRegisterReturn } from "react-hook-form";

interface PolicyFieldProps {
  id: string;
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  required?: boolean;
  /** Numeric field: unit shown at the end ("%", "ngày", "giờ"); none = a plain text field. */
  suffix?: string;
  decimal?: boolean;
  placeholder?: string;
}

/** One field of the policy forms: a number with its unit (`NumberInput`), or plain text (time, note). */
export function PolicyField({
  id,
  label,
  registration,
  error,
  required = false,
  suffix,
  decimal = false,
  placeholder,
}: PolicyFieldProps) {
  return (
    <FormField id={id} label={label} required={required} error={error}>
      {suffix ? (
        <NumberInput
          suffix={suffix}
          decimal={decimal}
          keepRaw={decimal}
          className={`${FORM_INPUT_CLASS} w-full tabular-nums`}
          {...fieldA11y(id, error)}
          {...registration}
        />
      ) : (
        <Input
          className={FORM_INPUT_CLASS}
          placeholder={placeholder}
          {...fieldA11y(id, error)}
          {...registration}
        />
      )}
    </FormField>
  );
}
