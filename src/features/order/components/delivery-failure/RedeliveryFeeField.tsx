"use client";

import { useId } from "react";

import { REDELIVERY_LABELS, REDELIVERY_LIMITS } from "@/constants";

import { MoneyInput } from "@/components/shared/MoneyInput";
import { Label } from "@/components/ui/label";

import { FormFieldError, RequiredMark } from "../FormFieldError";

import type { ReactNode } from "react";

const F = REDELIVERY_LABELS.fee;

/**
 * Ô "Phí giao lại (VND, chưa VAT)" (§2.C): bắt buộc, KHÔNG điền sẵn (kể cả 0), số nguyên ≥ 0, ≤ 15 chữ số. Khoá ở 0 khi
 * nguyên nhân không của khách hoặc hợp đồng không có điều khoản giao thất bại — kèm câu giải thích. VAT do hệ thống tính
 * theo thuế suất của ngày quyết định nên ở đây chỉ ghi "chưa VAT". `suggestion` là khe gợi ý phí đặt cạnh ô.
 */
export function RedeliveryFeeField({
  value,
  onChange,
  onBlur,
  lock,
  error,
  suggestion,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  /** Lý do khoá ở 0, hoặc null khi được nhập. */
  lock: string | null;
  error: string | undefined;
  suggestion: ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-ink-secondary text-xs font-medium">
        {F.label} <RequiredMark />
      </Label>
      <MoneyInput
        id={id}
        value={value}
        onChange={(next) => onChange(next.slice(0, REDELIVERY_LIMITS.feeMaxDigits))}
        onBlur={onBlur}
        disabled={lock !== null}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
      />
      <p id={hintId} className="text-ink-secondary text-xs">
        {lock ?? F.hint}
      </p>
      <FormFieldError id={errorId} message={error} />
      {suggestion}
    </div>
  );
}
