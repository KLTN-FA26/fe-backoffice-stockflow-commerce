"use client";

import { Controller, useWatch } from "react-hook-form";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_DEAL_LABELS } from "@/constants/labels-quote-deal";
import { formatDate } from "@/lib/format/date";
import { formatDeliveryAddress } from "@/features/quote/delivery-selectors";
import { todayVn } from "@/features/quote/form-schemas";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DatePicker } from "@/components/shared/DatePicker";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Textarea } from "@/components/ui/textarea";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const R = QUOTE_FORM_LABELS.request;

/** Ngày sau `iso` (`YYYY-MM-DD`): hiệu lực phải ở tương lai (BE, form-schemas). */
function nextDay(iso: string): string {
  return format(addDays(parseISO(iso), 1), "yyyy-MM-dd");
}

/** One read-only fact of the request (label above, value below), as the form's other fields stand. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-ink-secondary text-[0.8125rem] font-medium">{label}</dt>
      <dd className="text-ink-primary text-sm break-words">{children}</dd>
    </div>
  );
}

/**
 * Mục "Giao hàng & hiệu lực" của báo giá: dự án, yêu cầu giá, địa chỉ giao, số đợt và ngày giao là của yêu cầu giá đã có
 * giá vốn (HOP-DONG-API 2026-12-18 §6.2), chỉ đọc — muốn đổi thì Sale gửi lại yêu cầu. Khách đứng ở thẻ "Khách hàng" của
 * `QuoteSummaryPanel`. Sale chỉ sửa hiệu lực. Ngày chọn bằng `DatePicker` dd/MM/yyyy (BO-UX-3) — form vẫn giữ `YYYY-MM-DD`
 * gửi BE.
 */
export function QuoteGeneralFields({
  form,
  quote,
  progress,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote: Quote;
  /** "✓ Xong" / "Còn thiếu n" của phần này (kế hoạch 2). */
  progress?: ReactNode;
}) {
  const { control, formState } = form;
  const { errors } = formState;
  const today = todayVn();
  const validUntil = useWatch({ control, name: "validUntil" });
  // "còn N ngày" kể từ hôm nay cạnh ô hiệu lực — Sale thấy ngay hạn điền sẵn là bao lâu (R6).
  const daysLeft = /^\d{4}-\d{2}-\d{2}$/.test(validUntil ?? "")
    ? differenceInCalendarDays(parseISO(validUntil), parseISO(today))
    : null;
  const request = quote.pricingRequest;
  return (
    <DetailPanel title={QUOTE_FORM_LABELS.sections.delivery} step={1} progress={progress}>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <dl className="contents">
          <Fact label={R.project}>{quote.projectName ?? R.none}</Fact>
          <Fact label={R.number}>
            {request ? (
              // The address, batches and date are changed on the request, so the form leads there.
              <PermittedLink
                permission={PRICING_REQUEST_PERMISSIONS.viewPage}
                href={ADMIN_ROUTES.pricingRequests.detail(request.id)}
                className="text-accent-text font-mono hover:underline"
                plainClassName="font-mono"
                newTab
              >
                {QUOTE_DEAL_LABELS.requestOf(request.requestNumber, request.revisionNo)}
              </PermittedLink>
            ) : (
              R.none
            )}
          </Fact>
          <Fact label={R.address}>
            {quote.deliveryAddress ? formatDeliveryAddress(quote.deliveryAddress) : R.none}
          </Fact>
          <Fact label={R.batches}>
            {quote.plannedDeliveryBatches
              ? `${quote.plannedDeliveryBatches} ${R.batchesUnit}`
              : R.none}
          </Fact>
          <Fact label={QUOTE_FORM_LABELS.deliverBy}>
            {quote.requestedDeliveryDate ? formatDate(quote.requestedDeliveryDate) : R.none}
          </Fact>
        </dl>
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
          className={`${FORM_TEXTAREA_CLASS} max-h-48 min-h-9 py-1.5`}
        />
      </FormField>
    </DetailPanel>
  );
}
