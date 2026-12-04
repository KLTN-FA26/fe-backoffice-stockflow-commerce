"use client";

import { useEffect } from "react";
import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FEE_LABELS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { PLATE_FEE_LABELS as P } from "@/constants/labels-quote-pricing";
import { PRICING_SETTINGS_PERMISSIONS } from "@/constants/pricing-settings";
import { useCan } from "@/lib/auth";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { usePlateFeeDefault } from "@/features/quote/quote-pricing-queries";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const PREFILL = { shouldDirty: true, shouldValidate: true } as const;

/**
 * One plate fee (14 BR-17; pricing plan 2026-12-03 §3, flow audit round 2 B5): the amount and its own VAT rate. With
 * `sales-pricing-settings:READ` the plate-fee table's default for the SKU fills an empty amount / rate once and is named
 * under the fields — Sales may change both. Without the code nothing is looked up (the BE still applies its default to
 * an empty rate).
 */
export function PlateFeeField({
  form,
  index,
  sku,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  sku: string;
}) {
  const canLookup = useCan(PRICING_SETTINGS_PERMISSIONS.read);
  const lookup = usePlateFeeDefault(sku, canLookup);
  const fallback = lookup.data;
  const [amount, taxRate] = useWatch({
    control: form.control,
    name: [`plateFees.${index}.amount`, `plateFees.${index}.taxRate`],
  });
  const errors = form.formState.errors.plateFees?.[index];
  const id = `plate-fee-${index}`;
  const rateId = `plate-fee-rate-${index}`;

  useEffect(() => {
    if (!fallback) return;
    if (fallback.amount !== null && form.getValues(`plateFees.${index}.amount`) === "")
      form.setValue(`plateFees.${index}.amount`, String(fallback.amount), PREFILL);
    if ((form.getValues(`plateFees.${index}.taxRate`) ?? "") === "")
      form.setValue(`plateFees.${index}.taxRate`, String(fallback.taxRatePercent), PREFILL);
  }, [fallback, form, index]);

  const note = fallback
    ? P.defaultOf(
        fallback.amount === null ? null : formatMoney(fallback.amount, "VND"),
        formatRatePercent(fallback.taxRatePercent),
      )
    : null;
  const amountHint = amount === "" ? QUOTE_FORM_LABELS.fees.plateHint : (note ?? undefined);
  return (
    <div className="grid gap-x-3 sm:grid-cols-[1fr_9rem]">
      <FormField
        id={id}
        label={`${QUOTE_FEE_LABELS.PLATE_FEE} — ${sku}`}
        error={errors?.amount?.message}
        hint={amountHint}
      >
        <Controller
          control={form.control}
          name={`plateFees.${index}.amount`}
          render={({ field }) => (
            <MoneyInput
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              echo
              {...fieldA11y(id, errors?.amount?.message, !!amountHint)}
            />
          )}
        />
      </FormField>
      <FormField
        id={rateId}
        label={P.taxRateOf(sku)}
        error={errors?.taxRate?.message}
        hint={(taxRate ?? "") === "" ? P.taxRateHint : undefined}
      >
        <Input
          inputMode="decimal"
          {...fieldA11y(rateId, errors?.taxRate?.message, (taxRate ?? "") === "")}
          {...form.register(`plateFees.${index}.taxRate`)}
        />
      </FormField>
    </div>
  );
}
