"use client";

import { Controller, useWatch } from "react-hook-form";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { todayVn } from "@/features/quote/form-schemas";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { DatePicker } from "@/components/shared/DatePicker";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { Textarea } from "@/components/ui/textarea";

import { QuoteDeliveryPlanFields } from "./QuoteDeliveryPlanFields";
import { QuoteProjectField } from "./QuoteProjectField";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";
import type { ProjectsState } from "./QuoteProjectField";

/** Ngày sau `iso` (`YYYY-MM-DD`): hiệu lực phải ở tương lai (BE, form-schemas). */
function nextDay(iso: string): string {
  return format(addDays(parseISO(iso), 1), "yyyy-MM-dd");
}

/**
 * Mục "Khách & giao hàng" của báo giá (GIAO-DIEN §1.2): khách, hiệu lực, ngày giao khách yêu cầu; địa chỉ giao, kho dự kiến
 * xuất, số đợt giao (VC-7, VC-9, VC-10). Lưới 3 cột, ô nhập giãn hết cột và cùng chiều cao.
 * Ngày chọn bằng `DatePicker` dd/MM/yyyy (BO-UX-3) — form vẫn giữ `YYYY-MM-DD` gửi BE.
 */
export function QuoteGeneralFields({
  form,
  customerLocked,
  quote,
  projects,
  progress,
}: {
  form: UseFormReturn<QuoteFormValues>;
  customerLocked: boolean;
  /** "✓ Xong" / "Còn thiếu n" của phần này (kế hoạch 2). */
  progress?: ReactNode;
  /** Dự án của khách (flow audit 2026-12-03 §2). */
  projects: ProjectsState;
  /** The saved quote: its delivery address snapshot and warehouse name show before the lists load. */
  quote?: Quote;
}) {
  const { control, formState } = form;
  const { errors } = formState;
  const today = todayVn();
  const validUntil = useWatch({ control, name: "validUntil" });
  // "còn N ngày" kể từ hôm nay cạnh ô hiệu lực — Sale thấy ngay hạn điền sẵn là bao lâu (R6).
  const daysLeft = /^\d{4}-\d{2}-\d{2}$/.test(validUntil ?? "")
    ? differenceInCalendarDays(parseISO(validUntil), parseISO(today))
    : null;
  return (
    <DetailPanel title={QUOTE_FORM_LABELS.sections.customer} step={1} progress={progress}>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <Controller
          control={control}
          name="customerId"
          render={({ field }) => (
            <CustomerPicker
              idPrefix="quote"
              value={field.value}
              onChange={(next: string) => {
                // Dự án thuộc khách: đổi khách thì chọn lại dự án.
                if (next !== field.value) form.setValue("projectId", "", { shouldDirty: true });
                field.onChange(next);
              }}
              error={errors.customerId?.message}
              locked={customerLocked}
            />
          )}
        />
        <QuoteProjectField form={form} quote={quote} projects={projects} />
        <FormField
          id="quote-valid"
          label="Hiệu lực đến hết ngày"
          required
          error={errors.validUntil?.message}
          hint={
            daysLeft !== null && daysLeft > 0
              ? QUOTE_FORM_LABELS.validity.daysLeft(daysLeft)
              : !validUntil
                ? QUOTE_FORM_LABELS.missing.field
                : undefined
          }
        >
          <Controller
            control={control}
            name="validUntil"
            render={({ field }) => (
              <DatePicker
                ref={field.ref}
                value={field.value ?? ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
                min={nextDay(today)}
                {...fieldA11y(
                  "quote-valid",
                  errors.validUntil?.message,
                  daysLeft !== null && daysLeft > 0,
                )}
              />
            )}
          />
        </FormField>
        <FormField
          id="quote-delivery"
          label={`${QUOTE_FORM_LABELS.deliverBy} ${QUOTE_FORM_LABELS.optional}`}
          error={errors.requestedDeliveryDate?.message}
        >
          <Controller
            control={control}
            name="requestedDeliveryDate"
            render={({ field }) => (
              <DatePicker
                ref={field.ref}
                value={field.value ?? ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
                min={today}
                clearable
                {...fieldA11y("quote-delivery", errors.requestedDeliveryDate?.message)}
              />
            )}
          />
        </FormField>
        <QuoteDeliveryPlanFields form={form} quote={quote} />
      </div>
    </DetailPanel>
  );
}

/**
 * Mục "Điều khoản khác" (GIAO-DIEN §1.2): ô chữ riêng ở cuối form, không chen giữa các ô giao hàng. Khách đọc nó trên
 * cổng khách và trên PDF báo giá, sau các điều khoản chuẩn của công ty (BE `QuoteDocument`: "Điều khoản khác"); hợp đồng
 * không chép nó. Ô bắt đầu cao một dòng và giãn theo chữ (`field-sizing-content` của `Textarea`).
 * `step`: số thứ tự tiếp theo các thẻ giao hàng và phí đang hiển thị.
 */
export function QuoteTermsField({
  form,
  step,
}: {
  form: UseFormReturn<QuoteFormValues>;
  step: number;
}) {
  const error = form.formState.errors.terms?.message;
  return (
    <DetailPanel title={QUOTE_FORM_LABELS.sections.terms} step={step}>
      <FormField
        id="quote-terms"
        label={`${QUOTE_FORM_LABELS.terms.label} ${QUOTE_FORM_LABELS.optional}`}
        error={error}
        hint={QUOTE_FORM_LABELS.terms.hint}
      >
        <Textarea
          {...form.register("terms")}
          {...fieldA11y("quote-terms", error, true)}
          rows={1}
          maxLength={2000}
          className="max-h-48 min-h-9 py-1.5 text-sm"
        />
      </FormField>
    </DetailPanel>
  );
}
