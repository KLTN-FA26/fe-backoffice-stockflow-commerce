"use client";

import { FormField, fieldA11y } from "@/components/shared/FormField";
import {
  FORM_INPUT_CLASS,
  FORM_SELECT_CLASS,
  FORM_TEXTAREA_CLASS,
} from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { UseFormRegisterReturn } from "react-hook-form";

interface FieldBase {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
}

export function TextAreaField({
  id,
  label,
  required,
  error,
  register,
}: FieldBase & {
  register: UseFormRegisterReturn;
}) {
  return (
    <FormField id={id} label={label} required={required} error={error}>
      <Textarea {...fieldA11y(id, error)} rows={3} className={FORM_TEXTAREA_CLASS} {...register} />
    </FormField>
  );
}

/** Ô số nguyên (số cái, số ngày) — căn phải, mono. */
export function NumberField({
  id,
  label,
  required,
  error,
  register,
}: FieldBase & {
  register: UseFormRegisterReturn;
}) {
  return (
    <FormField id={id} label={label} required={required} error={error}>
      <Input
        {...fieldA11y(id, error)}
        inputMode="numeric"
        autoComplete="off"
        className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
        {...register}
      />
    </FormField>
  );
}

export function MoneyField({
  id,
  label,
  required,
  error,
  value,
  onChange,
  onBlur,
}: FieldBase & {
  value: string;
  onChange: (digits: string) => void;
  onBlur?: () => void;
}) {
  return (
    <FormField id={id} label={label} required={required} error={error}>
      <MoneyInput
        {...fieldA11y(id, error)}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        echo
        className={FORM_INPUT_CLASS}
      />
    </FormField>
  );
}

export function ChoiceField<V extends string>({
  id,
  label,
  required,
  error,
  value,
  onChange,
  options,
  placeholder,
}: FieldBase & {
  value: V | "" | undefined;
  onChange: (value: V) => void;
  options: readonly { value: V; label: string }[];
  placeholder?: string;
}) {
  const pick = (next: string) => {
    const option = options.find((item) => item.value === next);
    if (option) onChange(option.value);
  };
  return (
    <FormField id={id} label={label} required={required} error={error}>
      <Select value={value ?? ""} onValueChange={pick}>
        <SelectTrigger {...fieldA11y(id, error)} className={FORM_SELECT_CLASS}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <TitledSelectContent title={label}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </Select>
    </FormField>
  );
}
