"use client";

import { cn } from "cn";

import { CARTON_LABEL_FORMAT_PARTS, CARTON_LABEL_FORMATS } from "@/constants";

import type { CartonLabelFormat } from "@/constants";

/** Hình thu nhỏ của khổ: tờ A4 lưới 3 × 8 nhãn, hoặc dải cuộn nhiệt nhãn rời. */
function FormatGlyph({ format, checked }: { format: CartonLabelFormat; checked: boolean }) {
  const cell = cn(
    "rounded-[1px] transition-colors",
    checked ? "bg-ink-secondary" : "bg-border-strong",
  );
  if (format === "A4_SHEET") {
    return (
      <span className="border-border-default bg-bg-surface grid aspect-[210/297] h-14 grid-cols-3 gap-[2px] rounded-[2px] border p-[3px] shadow-(--sh-sm)">
        {Array.from({ length: 24 }, (_, index) => (
          <span key={index} className={cell} />
        ))}
      </span>
    );
  }
  return (
    <span className="border-border-default bg-bg-surface flex h-14 w-9 flex-col gap-[3px] overflow-hidden rounded-t-[2px] border border-b-0 px-[3px] pt-[3px] shadow-(--sh-sm)">
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} className={cn(cell, "aspect-[60/40] w-full shrink-0")} />
      ))}
    </span>
  );
}

/**
 * Chọn khổ nhãn in (tờ A4 / cuộn nhiệt) dạng hai thẻ có hình thu nhỏ — nhìn là biết in ra giấy gì. Radio thật nằm trong
 * thẻ (ẩn khỏi mắt, vẫn có tên truy cập và focus), nên ←/→ đổi lựa chọn như nhóm radio thường.
 */
export function LabelFormatPicker({
  legend,
  name,
  value,
  onChange,
  disabled,
}: {
  legend: string;
  name: string;
  value: CartonLabelFormat;
  onChange: (format: CartonLabelFormat) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="m-0 min-w-0 border-0 p-0">
      <legend className="text-ink-primary mb-2 text-[0.8125rem] font-medium">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {CARTON_LABEL_FORMATS.map((format) => {
          const checked = value === format;
          const parts = CARTON_LABEL_FORMAT_PARTS[format];
          return (
            <label
              key={format}
              className={cn(
                "has-focus-visible:ring-brand/30 flex cursor-pointer flex-col items-start gap-2.5 rounded-[var(--r-md)] border p-3 transition-colors has-focus-visible:ring-2 has-disabled:cursor-not-allowed has-disabled:opacity-60",
                checked
                  ? "border-ink-primary bg-bg-surface shadow-(--sh-sm)"
                  : "border-border-default hover:border-border-strong bg-bg-surface",
              )}
            >
              <input
                type="radio"
                name={name}
                value={format}
                checked={checked}
                onChange={() => onChange(format)}
                className="sr-only"
              />
              <span className="bg-bg-subtle flex h-[72px] w-full items-end justify-center rounded-[var(--r-sm)] pt-2">
                <FormatGlyph format={format} checked={checked} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-ink-primary text-[0.8125rem] font-medium">{parts.name}</span>
                <span className="text-ink-tertiary text-xs">{parts.detail}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
