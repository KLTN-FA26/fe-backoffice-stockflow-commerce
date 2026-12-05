"use client";

import { DESIGN_REVIEW_LABELS } from "@/constants";

import { SKU_MAX_LENGTH } from "@/lib/validation/sku";

import { Input } from "@/components/ui/input";

import type { CustomerSkuState } from "@/features/design-review/queries";

/**
 * Ô SKU riêng của khách khi duyệt (kltn-docs 12 §4.5, chốt lại 2026-12-05): điền sẵn `<SKU quy cách>-`, Điều phối gõ phần
 * đuôi; dưới ô là lỗi (sai luật / trùng) hoặc "Đang kiểm tra…" / "SKU dùng được". `error` (vd trùng trong cùng lần
 * duyệt tất cả) đè lên trạng thái của ô.
 */
export function CustomerSkuField({
  id,
  prefix,
  value,
  onChange,
  state,
  error,
  disabled,
  label,
  showHint = true,
}: {
  id: string;
  prefix: string;
  value: string;
  onChange: (value: string) => void;
  state: CustomerSkuState | undefined;
  error?: string | null;
  disabled?: boolean;
  /** Nhãn đọc cho screen reader khi ô nằm trong bảng (không có `<label>` hiện). */
  label?: string;
  showHint?: boolean;
}) {
  const problem =
    error ?? (state?.status === "invalid" || state?.status === "refused" ? state.message : null);
  const describedBy = `${id}-status`;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={SKU_MAX_LENGTH}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        aria-invalid={problem ? true : undefined}
        aria-describedby={describedBy}
        className="font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums"
      />
      <div id={describedBy} className="text-xs">
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : state?.status === "checking" ? (
          <p role="status" className="text-ink-secondary">
            {DESIGN_REVIEW_LABELS.customerSkuChecking}
          </p>
        ) : state?.status === "ok" ? (
          <p role="status" className="text-positive-ink">
            {DESIGN_REVIEW_LABELS.customerSkuAvailable}
          </p>
        ) : null}
        {showHint && (
          <p className="text-ink-tertiary">{DESIGN_REVIEW_LABELS.customerSkuHint(prefix)}</p>
        )}
      </div>
    </div>
  );
}
