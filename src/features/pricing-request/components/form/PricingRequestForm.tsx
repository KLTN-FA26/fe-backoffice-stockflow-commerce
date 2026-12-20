"use client";

import { useState } from "react";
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
  const [localErrors, setErrors] = useState<Record<string, string>>({});
  const errors = { ...serverErrors, ...localErrors };
  const change = (patch: Partial<PricingRequestFormValues>) =>
    setForm((current) => ({ ...current, ...patch }));
  const submit = () => {
    const parsed = pricingRequestFormSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[issue.path.join(".")] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    onSubmit(parsed.data);
  };
  return (
    <form className="space-y-5 pb-24" onSubmit={(event) => (event.preventDefault(), submit())}>
      {/* The page's name is the breadcrumb (style Vercel): the heading is for screen readers only. */}
      <h1 className="sr-only">{title}</h1>
      <FormErrorNotice message={error} />
      {returnedNote && <Notice tone="warning">{returnedNote}</Notice>}
      <DetailPanel title={F.general} description={notes?.length ? notes.join(" · ") : undefined}>
        <div className="space-y-4">
          {/* CustomerPicker carries its own label and error line. */}
          <div className="max-w-md">
            <CustomerPicker
              idPrefix="pricing-customer"
              value={form.customerId}
              locked={customerLocked}
              error={errors.customerId}
              onChange={(customerId) => change({ customerId, deliveryAddressId: "", lines: [] })}
            />
          </div>
          <DeliveryFields form={form} errors={errors} wish={wish} onChange={change} />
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
