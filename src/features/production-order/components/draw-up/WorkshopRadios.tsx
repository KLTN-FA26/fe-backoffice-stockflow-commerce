"use client";

import { useId } from "react";

import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";

import { printsOf } from "@/features/production-order/workshop-choice";

import type { WorkshopOption } from "@/features/production-order/workshop-choice-schemas";

/** Chọn một xưởng khi số thùng đã biết trước (đơn bù thùng hỏng): tên, ngày làm, in được mấy mã trong số cần bù. */
export function WorkshopRadios({
  options,
  value,
  skus,
  onChange,
}: {
  options: readonly WorkshopOption[];
  value: string | null;
  skus: ReadonlySet<string>;
  onChange: (workshopId: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="text-ink-secondary mb-1 text-[0.8125rem] font-medium">{L.workshop}</legend>
      {options.map((option) => {
        const count = printsOf(option, skus);
        return (
          <label
            key={option.workshopId}
            className="border-border-default hover:bg-bg-muted has-[:checked]:border-brand flex cursor-pointer items-start gap-2 rounded-[var(--r-sm)] border px-3 py-2"
          >
            <input
              type="radio"
              name={name}
              aria-label={option.workshopName}
              checked={option.workshopId === value}
              onChange={() => onChange(option.workshopId)}
              className="accent-brand mt-0.5"
            />
            <span>
              <span className="text-ink-primary block text-[0.8125rem] font-medium">
                {option.workshopName}
              </span>
              <span className="text-ink-secondary block text-xs">
                {L.leadDays(option.standardLeadDays)}
                {count.total > 0 && ` · ${L.prints(count)}`}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
