"use client";

import { useId } from "react";

import { FEE_BEARER_LABELS as L } from "@/constants/labels-payment";
import { FEE_BEARERS } from "@/constants/payment";

import { RequiredMark } from "../FormFieldError";

import type { FeeBearer } from "@/constants/payment";

/** Giá trị của ô: "" = chưa chọn (không có mặc định — HOP-DONG-API-2 §C7). */
export type FeeBearerChoice = FeeBearer | "";

export function isFeeBearer(value: unknown): value is FeeBearer {
  return FEE_BEARERS.some((bearer) => bearer === value);
}

/**
 * "Bên chịu phí: Khách / Công ty" (HOP-DONG-API-2 §C7, E-BO9; docs 15 §4.6 bước 18–19, 17 §4.8 bước 30, 33, D46, D50).
 * Không chọn sẵn bên nào: người quyết phải tự chọn khi có phí — BE từ chối thiếu bên chịu phí (400
 * CANCELLATION_FEE_BEARER_REQUIRED) và không có mặc định. Chọn "Công ty" thì nói rõ hệ quả (khách không trả khoản này).
 */
export function FeeBearerField({
  value,
  onChange,
  error,
}: {
  value: FeeBearerChoice;
  onChange: (value: FeeBearer) => void;
  error: string | undefined;
}) {
  const baseId = useId();
  const errorId = `${baseId}-error`;
  const hintId = `${baseId}-hint`;
  const describedBy =
    [error ? errorId : null, value === "COMPANY" ? hintId : null].filter(Boolean).join(" ") ||
    undefined;
  return (
    <fieldset aria-required="true" className="space-y-1.5">
      <legend className="text-ink-primary text-[0.8125rem] font-medium">
        {L.legend} <RequiredMark />
      </legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {FEE_BEARERS.map((bearer) => (
          <label key={bearer} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name={`${baseId}-bearer`}
              value={bearer}
              checked={value === bearer}
              onChange={() => onChange(bearer)}
              aria-describedby={describedBy}
              className="accent-brand"
            />
            <span className="text-ink-primary text-[0.8125rem]">{L[bearer]}</span>
          </label>
        ))}
      </div>
      {value === "COMPANY" && (
        <p id={hintId} className="text-ink-secondary text-xs">
          {L.companyHint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </fieldset>
  );
}
