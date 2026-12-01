"use client";

import { Controller, useWatch } from "react-hook-form";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { todayVn } from "@/features/quote/form-schemas";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { Card } from "@/components/shared/Card";
import { DatePicker } from "@/components/shared/DatePicker";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { Textarea } from "@/components/ui/textarea";

import { QuoteDeliveryPlanFields } from "./QuoteDeliveryPlanFields";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

/** Ngày sau `iso` (`YYYY-MM-DD`): hiệu lực phải ở tương lai (BE, form-schemas). */
function nextDay(iso: string): string {
  return format(addDays(parseISO(iso), 1), "yyyy-MM-dd");
}

/**
 * "Thông tin chung" của báo giá: khách, hiệu lực, ngày giao khách yêu cầu, địa chỉ giao, kho dự kiến xuất, số đợt giao
 * (VC-7, VC-9, VC-10), điều khoản. Ngày chọn bằng `DatePicker`
 * dd/MM/yyyy (BO-UX-3) — form vẫn giữ `YYYY-MM-DD` gửi BE.
 */
export function QuoteGeneralFields({
  form,
  customerLocked,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  customerLocked: boolean;
  /** The saved quote: its delivery address snapshot and warehouse name show before the lists load. */
  quote?: Quote;
}) {
  const { control, formState, register } = form;
  const { errors } = formState;
  const today = todayVn();
  const validUntil = useWatch({ control, name: "validUntil" });
  // "còn N ngày" kể từ hôm nay cạnh ô hiệu lực — Sale thấy ngay hạn điền sẵn là bao lâu (R6).
  const daysLeft = /^\d{4}-\d{2}-\d{2}$/.test(validUntil ?? "")
    ? differenceInCalendarDays(parseISO(validUntil), parseISO(today))
    : null;
  return (
    <Card className="grid gap-4 md:grid-cols-2">
      <h2 className="text-ink-primary text-sm font-semibold md:col-span-2">Thông tin chung</h2>
      <Controller
        control={control}
        name="customerId"
        render={({ field }) => (
          <CustomerPicker
            idPrefix="quote"
            value={field.value}
            onChange={field.onChange}
            error={errors.customerId?.message}
            locked={customerLocked}
          />
        )}
      />
      <FormField
        id="quote-valid"
        label="Hiệu lực đến hết ngày"
        required
        error={errors.validUntil?.message}
        hint={
          daysLeft !== null && daysLeft > 0
            ? QUOTE_FORM_LABELS.validity.daysLeft(daysLeft)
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
        label={`Ngày giao khách yêu cầu ${QUOTE_FORM_LABELS.optional}`}
        error={errors.requestedDeliveryDate?.message}
        hint="Không ở quá khứ."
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
              {...fieldA11y("quote-delivery", errors.requestedDeliveryDate?.message, true)}
            />
          )}
        />
      </FormField>
      <QuoteDeliveryPlanFields form={form} quote={quote} />
      <FormField
        id="quote-terms"
        label={`Điều khoản ${QUOTE_FORM_LABELS.optional}`}
        error={errors.terms?.message}
        className="md:col-span-2"
      >
        <Textarea
          {...register("terms")}
          {...fieldA11y("quote-terms", errors.terms?.message)}
          rows={3}
          maxLength={2000}
        />
      </FormField>
    </Card>
  );
}
