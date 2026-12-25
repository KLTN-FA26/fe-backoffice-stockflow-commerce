"use client";

import { DESIGN_REVIEW_LABELS } from "@/constants";

import { SKU_MAX_LENGTH } from "@/lib/validation/sku";

import { Input } from "@/components/ui/input";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";

import type { CustomerSkuState } from "@/features/design-review/queries";

/**
 * Ô SKU riêng của khách khi duyệt (kltn-docs 12 §4.5, chốt lại 2026-12-05): điền sẵn `<SKU quy cách>-`, Điều phối gõ phần
 * đuôi; dưới ô chỉ hiện lỗi đỏ (sai luật / trùng) hoặc "Đang kiểm tra…". Không báo "dùng được": lúc gõ chỉ kiểm mã,
 * còn quy cách có cấp được SKU không thì BE kiểm lúc bấm Duyệt — câu "dùng được" sẽ gây hiểu nhầm. `error` (vd trùng
 * trong cùng lần duyệt tất cả) đè lên trạng thái của ô.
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
        className={`${FORM_INPUT_CLASS} font-[family-name:var(--font-mono)] tabular-nums`}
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
        ) : null}
        {showHint && (
          <p className="text-ink-tertiary">{DESIGN_REVIEW_LABELS.customerSkuHint(prefix)}</p>
        )}
      </div>
    </div>
  );
}
