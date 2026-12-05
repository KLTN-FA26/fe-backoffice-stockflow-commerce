"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";

import { DesiredDeliveryHint } from "./DesiredDeliveryHint";
import { QuoteDeliveryAddressField } from "./QuoteDeliveryAddressField";
import { QuoteOriginWarehouseField } from "./QuoteOriginWarehouseField";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.deliveryPlan;

/**
 * The delivery plan the shipping fee is priced for (HOP-DONG-API shipping-fee-2026-12-01 §1.2, §1.7):
 * - the delivery address (VC-7) and the warehouse the goods should leave from (VC-9) — the BE takes the quote's
 *   province from the address, so there is no province field;
 * - planned batches 1..20 (VC-10) — changing it splits every line evenly again (§1.2 default).
 */
export function QuoteDeliveryPlanFields({
  form,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
}) {
  const { control, formState } = form;
  const { errors } = formState;
  const customerId = useWatch({ control, name: "customerId" });
  const snapshot = quote?.deliveryAddress
    ? { address: quote.deliveryAddress, addressId: quote.deliveryAddressId }
    : null;
  return (
    <>
      <QuoteDeliveryAddressField form={form} customerId={customerId ?? ""} snapshot={snapshot} />
      <QuoteOriginWarehouseField form={form} savedName={quote?.originWarehouseName} />
      <FormField
        id="quote-batches"
        label={L.batches}
        required
        error={errors.plannedDeliveryBatches?.message}
      >
        <Controller
          control={control}
          name="plannedDeliveryBatches"
          render={({ field }) => (
            // Keep the control aligned with the other full-column delivery fields.
            <div className="w-full">
              <NumberInput
                name={field.name}
                ref={field.ref}
                value={field.value ?? ""}
                // §1.2: another batch count splits every line evenly again (useBatchSplitReset).
                onChange={(event) => field.onChange(event.target.value.slice(0, 2))}
                onBlur={field.onBlur}
                suffix={L.batchesUnit}
                className="w-full"
                {...fieldA11y("quote-batches", errors.plannedDeliveryBatches?.message)}
              />
            </div>
          )}
        />
        <DesiredDeliveryHint form={form} quote={quote} />
      </FormField>
    </>
  );
}
