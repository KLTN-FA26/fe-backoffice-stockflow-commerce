"use client";

import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { FORM_INPUT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { belowMoq } from "../../input-schemas";

import type { PricingRequestFormValues } from "../../input-schemas";

/**
 * Ghi chú cho Điều phối, lý do dưới tối thiểu (HOP-DONG-API-L6 §F(1): bắt buộc khi có dòng dưới MOQ; hiện cả khi BE báo
 * thiếu hoặc bản cũ đã có lý do — bản sửa không biết MOQ), và lý do sửa khi gửi lại bản sửa.
 */
export function NoteFields({
  form,
  errors,
  onChange,
}: {
  form: PricingRequestFormValues;
  errors: Record<string, string>;
  onChange: (patch: Partial<PricingRequestFormValues>) => void;
}) {
  return (
    <>
      <FormField
        id="pricing-note"
        label={F.salesNote}
        error={errors.salesNote}
        className="col-span-2"
      >
        <Textarea
          className={FORM_TEXTAREA_CLASS}
          id="pricing-note"
          value={form.salesNote}
          maxLength={PRICING_REQUEST_LIMITS.salesNoteMax}
          onChange={(event) => onChange({ salesNote: event.target.value })}
        />
      </FormField>
      {(form.lines.some(belowMoq) || form.belowMoqNote !== "" || !!errors.belowMoqNote) && (
        <FormField
          id="pricing-below-moq"
          label={F.belowMoqNote}
          required={form.lines.some(belowMoq) || !!errors.belowMoqNote}
          error={errors.belowMoqNote}
          className="col-span-2"
        >
          <Input
            className={FORM_INPUT_CLASS}
            id="pricing-below-moq"
            aria-required={form.lines.some(belowMoq) || !!errors.belowMoqNote}
            value={form.belowMoqNote}
            maxLength={PRICING_REQUEST_LIMITS.belowMoqNoteMax}
            onChange={(event) => onChange({ belowMoqNote: event.target.value })}
          />
        </FormField>
      )}
      {form.revisionReason !== null && (
        <FormField
          id="pricing-reason"
          label={F.revisionReason}
          required
          error={errors.revisionReason}
          className="col-span-2"
        >
          <Input
            className={FORM_INPUT_CLASS}
            id="pricing-reason"
            value={form.revisionReason}
            maxLength={PRICING_REQUEST_LIMITS.reasonMax}
            onChange={(event) => onChange({ revisionReason: event.target.value })}
          />
        </FormField>
      )}
    </>
  );
}
