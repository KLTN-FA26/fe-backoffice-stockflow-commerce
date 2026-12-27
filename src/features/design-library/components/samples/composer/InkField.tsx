"use client";

import { useId } from "react";
import { cn } from "cn";

import { SAMPLE_INK_LABELS, SAMPLE_INKS } from "@/constants";

import { inkHex } from "@/features/design-library/sample/sample-doc";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

import type { SampleColour, SampleInk } from "@/constants";

interface InkFieldProps {
  label: string;
  /** Tên đầy đủ cho trình đọc màn hình khi nhãn ngắn lặp lại ở nhiều hình. */
  accessibleLabel?: string;
  value: SampleInk;
  colours: Record<SampleColour, string>;
  error?: string;
  disabled?: boolean;
  onChange: (ink: SampleInk) => void;
}

/** Chọn một trong bốn màu của mẫu, hoặc để trống lộ nền sản phẩm. */
export function InkField({
  label,
  accessibleLabel = label,
  value,
  colours,
  error,
  disabled,
  onChange,
}: InkFieldProps) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-1 disabled:opacity-50">
      <legend className={FIELD_LABEL_CLASS}>
        <span aria-hidden={accessibleLabel === label ? undefined : true}>{label}</span>
        {accessibleLabel !== label && <span className="sr-only">{accessibleLabel}</span>}
      </legend>
      <div className="flex flex-wrap items-center gap-1.5">
        {SAMPLE_INKS.map((ink) => (
          <label
            key={ink}
            title={SAMPLE_INK_LABELS[ink]}
            className={cn(
              "border-border-strong has-focus-visible:ring-brand/30 relative size-7 cursor-pointer overflow-hidden rounded-(--r-sm) border has-focus-visible:ring-2",
              ink === value && "ring-brand ring-2 ring-offset-2",
            )}
            style={{ backgroundColor: inkHex(colours, ink) }}
          >
            <input
              type="radio"
              name={name}
              aria-label={SAMPLE_INK_LABELS[ink]}
              checked={ink === value}
              onChange={() => onChange(ink)}
              className="absolute inset-0 size-full cursor-pointer appearance-none"
            />
            {ink === "PAPER" && (
              // Vạch chéo: ô trắng trơn trông như một màu
              <svg viewBox="0 0 10 10" aria-hidden className="text-ink-tertiary size-full">
                <path d="M0 10 L10 0" stroke="currentColor" strokeWidth={0.8} />
              </svg>
            )}
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </fieldset>
  );
}
