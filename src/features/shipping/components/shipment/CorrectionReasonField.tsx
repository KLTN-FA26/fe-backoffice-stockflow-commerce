"use client";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { FieldError } from "../primitives";

import type { UseFormRegisterReturn } from "react-hook-form";

const C = UI_LABELS.shipping.shipment.correction;

/** Lý do sửa — bắt buộc, ≤ 500 ký tự; BE lưu cùng lần sửa (docs 09 §4.3 bước 5). */
export function CorrectionReasonField({
  register,
  length,
  error,
}: {
  register: UseFormRegisterReturn;
  /** Số ký tự đang nhập — bộ đếm "0/500" thay cho câu gợi ý. */
  length: number;
  error?: string;
}) {
  return (
    <div>
      <Label htmlFor="correction-reason" className={`${FIELD_LABEL_CLASS} mb-1 block`}>
        <span>
          {C.reason} <span className="text-danger">*</span>
        </span>
      </Label>
      <Textarea
        id="correction-reason"
        rows={3}
        maxLength={SHIPPING_LIMITS.cancelReasonMax}
        placeholder={C.reasonPlaceholder}
        aria-invalid={error ? true : undefined}
        aria-describedby="correction-reason-count"
        className={FORM_TEXTAREA_CLASS}
        {...register}
      />
      <p
        id="correction-reason-count"
        className="text-ink-tertiary mt-1 text-right text-xs tabular-nums"
      >
        {length}/{SHIPPING_LIMITS.cancelReasonMax}
      </p>
      <FieldError>{error}</FieldError>
    </div>
  );
}
