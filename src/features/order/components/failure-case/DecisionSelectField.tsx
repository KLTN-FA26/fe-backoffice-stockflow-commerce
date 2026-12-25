"use client";

import { useId } from "react";

import { FormField, fieldA11y } from "@/components/shared/FormField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";

import type { ReactNode } from "react";

export interface DecisionOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Ô chọn một của hộp thoại quyết định — combobox dùng chung (backoffice-erp-ui C19), nhãn + gợi ý + lỗi qua `FormField`. */
export function DecisionSelectField({
  label,
  placeholder,
  options,
  value,
  error,
  hint,
  required = true,
  onChange,
}: {
  label: string;
  placeholder?: string;
  options: readonly DecisionOption[];
  value: string;
  error: string | undefined;
  hint?: ReactNode;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <FormField id={id} label={label} required={required} error={error} hint={hint}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger {...fieldA11y(id, error, hint !== undefined)} className={FORM_SELECT_CLASS}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
