"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { Notice } from "@/components/shared/Notice";

import { pricingRequestFormSchema } from "../../input-schemas";
import { DeliveryFields } from "./DeliveryFields";
import { LinesEditor } from "./LinesEditor";

import type { PricingRequestFormValues } from "../../input-schemas";

/**
 * Sale chốt yêu cầu (HOP-DONG-API §2.5 / §2.6): số thùng từng SKU, địa chỉ giao, số đợt và số thùng mỗi đợt; gợi ý của
 * khách chỉ để xem. Kiểm tra tại chỗ đúng luật BE (`pricingRequestFormSchema`), BE kiểm lại.
 */
/** The schema's first message per field path (`lines.0.cartons`, `batches.1`, …). */
function fieldErrorsOf(values: PricingRequestFormValues): Record<string, string> {
  const parsed = pricingRequestFormSchema.safeParse(values);
  const errors: Record<string, string> = {};
  if (!parsed.success)
    for (const issue of parsed.error.issues) errors[issue.path.join(".")] ??= issue.message;
  return errors;
}

export function PricingRequestForm({
  initial,
  title,
  submitLabel,
  pending,
  error,
  serverErrors,
  wish,
  notes,
  customerLocked,
  returnedNote,
  onSubmit,
}: {
  initial: PricingRequestFormValues;
  title: string;
  submitLabel: string;
  pending: boolean;
  error?: string | null;
  /** Lỗi BE theo ô (`pricingFieldErrors`) — gộp dưới lỗi kiểm tại chỗ. */
  serverErrors?: Record<string, string>;
  wish?: string | null;
  notes?: readonly string[];
  customerLocked: boolean;
  /** Why the coordinator sent it back (revision form): kept in view while Sales edit. */
  returnedNote?: string | null;
  onSubmit: (values: PricingRequestFormValues) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  // Nothing is flagged before the first submit; from then on the errors follow the values as they are typed, so a
  // corrected field loses its message at once instead of at the next submit.
  const [submitted, setSubmitted] = useState(false);
  const localErrors = submitted ? fieldErrorsOf(form) : {};
  const errors = { ...serverErrors, ...localErrors };
  const change = (patch: Partial<PricingRequestFormValues>) =>
    setForm((current) => ({ ...current, ...patch }));
  // Date fields still showing typed text the form did not take (half typed, impossible): the form holds no date for
  // them, which is valid here, so saving would silently drop what Sales see. The field itself says why.
  const rejectedDates = useRef(new Set<string>());
  const submit = () => {
    setSubmitted(true);
    if (rejectedDates.current.size > 0) return;
    const parsed = pricingRequestFormSchema.safeParse(form);
    if (parsed.success) onSubmit(parsed.data);
  };
  return (
    <form className="space-y-5 pb-24" onSubmit={(event) => (event.preventDefault(), submit())}>
      {/* The page's name is the breadcrumb (style Vercel): the heading is for screen readers only. */}
      <h1 className="sr-only">{title}</h1>
      <FormErrorNotice message={error} />
      {returnedNote && <Notice tone="warning">{returnedNote}</Notice>}
      <DetailPanel title={F.general} description={notes?.length ? notes.join(" · ") : undefined}>
        <div className="space-y-4">
          {/* CustomerPicker carries its own label and error line; full width like the address under it. */}
          <CustomerPicker
            idPrefix="pricing-customer"
            value={form.customerId}
            locked={customerLocked}
            error={errors.customerId}
            onChange={(customerId) => change({ customerId, deliveryAddressId: "", lines: [] })}
          />
          <DeliveryFields
            form={form}
            errors={errors}
            wish={wish}
            onChange={change}
            onDateRejected={(key, rejected) => {
              if (rejected) rejectedDates.current.add(key);
              else rejectedDates.current.delete(key);
            }}
          />
        </div>
      </DetailPanel>
      <DetailPanel title={F.lines} count={form.lines.length} flush>
        <LinesEditor
          customerId={form.customerId}
          batchCount={form.batchCount}
          lines={form.lines}
          errors={errors}
          onChange={(lines) => change({ lines })}
        />
      </DetailPanel>
      <FormBottomBar>
        <button
          type="button"
          className={`border ${FORM_BAR_ACTION_CLASS.outline}`}
          onClick={() => router.back()}
        >
          {F.cancel}
        </button>
        <button type="submit" className={FORM_BAR_ACTION_CLASS.primary} disabled={pending}>
          {pending ? F.submitting : submitLabel}
        </button>
      </FormBottomBar>
    </form>
  );
}
