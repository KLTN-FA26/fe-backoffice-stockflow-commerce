"use client";

import { useId, useState } from "react";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";

interface PartNumberFieldProps {
  label: string;
  value: number;
  range: { min: number; max: number };
  /** Câu nói khoảng cho phép, hiện khi gõ ngoài khoảng. */
  rangeText: string;
  suffix?: string;
  /** Chỉ nhận số nguyên. */
  integer?: boolean;
  onChange: (value: number) => void;
}

const shown = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");

/** Ô số của màn soạn: đổi mẫu ngay khi số hợp lệ; số sai thì báo khoảng, rời ô thì về số đang dùng. */
export function PartNumberField({
  label,
  value,
  range,
  rangeText,
  suffix,
  integer = false,
  onChange,
}: PartNumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const read = (text: string) => (text.trim() === "" ? NaN : Number(text.trim().replace(",", ".")));
  const fits = (number: number) =>
    number >= range.min && number <= range.max && (!integer || Number.isInteger(number));
  const error = draft !== null && !fits(read(draft)) ? rangeText : undefined;
  return (
    <FormField id={id} label={label} error={error}>
      <NumberInput
        {...fieldA11y(id, error)}
        decimal
        keepRaw
        suffix={suffix}
        className={FORM_INPUT_CLASS}
        value={draft ?? shown(value)}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          if (fits(read(text))) onChange(read(text));
        }}
        onBlur={() => setDraft(null)}
      />
    </FormField>
  );
}
