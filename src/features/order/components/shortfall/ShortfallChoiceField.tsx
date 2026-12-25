"use client";

import { useId } from "react";

import { SHORTFALL_LABELS } from "@/constants";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

import { shortfallChoiceLabel } from "../../shortfall-card-lifecycle";

import type { ShortfallCard, ShortfallChoice } from "../../shortfall-card-schemas";

const L = SHORTFALL_LABELS;

/**
 * Các hướng của thẻ `SENT` (docs 17 §4.16 bước 71; GT-43): mỗi hướng một nút chọn tròn kèm lời giải thích; hướng
 * `available: false` (vd không còn đợt sau chưa release) bị vô hiệu và ghi rõ. Không chọn sẵn hướng nào.
 */
export function ShortfallChoiceField({
  options,
  value,
  onChange,
  error,
  disabled,
}: {
  options: ShortfallCard["options"];
  value: ShortfallChoice | null;
  onChange: (value: ShortfallChoice) => void;
  error: string | null;
  disabled?: boolean;
}) {
  const baseId = useId();
  const errorId = `${baseId}-error`;
  return (
    <fieldset
      className="space-y-2"
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className={`${FIELD_LABEL_CLASS} mb-1`}>
        {L.execute.choiceLegend} <span className="text-danger">*</span>
      </legend>
      {options.map((option) => (
        <label
          key={option.choice}
          className={
            option.available
              ? "flex cursor-pointer items-start gap-2"
              : "text-ink-tertiary flex items-start gap-2"
          }
        >
          <input
            type="radio"
            name={`${baseId}-choice`}
            checked={value === option.choice}
            disabled={disabled || !option.available}
            onChange={() => onChange(option.choice)}
            className="accent-brand mt-0.5"
          />
          <span className="min-w-0 text-[0.8125rem]">
            <span className="text-ink-primary font-medium">
              {shortfallChoiceLabel(option.choice, option.targetBatchSeq)}
            </span>
            <span className="text-ink-secondary block text-xs">
              {option.available ? (option.note ?? L.choiceHints[option.choice]) : L.unavailable}
            </span>
          </span>
        </label>
      ))}
      {error && (
        <p id={errorId} role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </fieldset>
  );
}
