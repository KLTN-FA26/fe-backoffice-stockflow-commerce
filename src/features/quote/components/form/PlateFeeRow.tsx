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
import { fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";

import { FEE_BOX, FEE_HINT, FEE_NUM, FEE_TD } from "./fee-cell-classes";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const PREFILL = { shouldDirty: true, shouldValidate: true } as const;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-danger mt-1 text-xs">
      {message}
    </p>
  );
}

/**
 * One plate fee, a row of the fee table under its SKU (14 BR-17; pricing plan 2026-12-03 §3, flow audit round 2 B5): the
 * amount and its own VAT rate. With `sales-pricing-settings:READ` the plate-fee table's default for the SKU fills an empty
 * amount / rate once and is named in the note column — Sales may change both. Without the code nothing is looked up (the
 * BE still applies its default to an empty rate).
 */
export function PlateFeeRow({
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
  const rateEmpty = (taxRate ?? "") === "";
  const typed = /^\d+$/.test(amount ?? "") ? Number(amount) : null;
  return (
    <tr>
      <th scope="row" className={`${FEE_TD} text-ink-primary text-left font-normal`}>
        <span className={FEE_BOX}>{QUOTE_FEE_LABELS.PLATE_FEE}</span>
      </th>
      <td className={FEE_TD}>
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
              aria-label={`${QUOTE_FEE_LABELS.PLATE_FEE} — ${sku}`}
              {...fieldA11y(id, errors?.amount?.message, !!amountHint)}
            />
          )}
        />
        <FieldError id={`${id}-error`} message={errors?.amount?.message} />
      </td>
      <td className={`${FEE_TD} text-ink-tertiary text-right`}>
        <span className={`${FEE_BOX} justify-end`}>—</span>
      </td>
      <td className={FEE_TD}>
        <div className="relative">
          <Input
            className={`${FORM_INPUT_CLASS} pr-7 text-right ${FEE_NUM}`}
            aria-label={P.taxRateOf(sku)}
            inputMode="decimal"
            {...fieldA11y(rateId, errors?.taxRate?.message, rateEmpty)}
            {...form.register(`plateFees.${index}.taxRate`)}
          />
          <span
            aria-hidden="true"
            className="text-ink-secondary pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs"
          >
            %
          </span>
        </div>
        {rateEmpty && (
          <p id={`${rateId}-hint`} className={FEE_HINT}>
            {P.taxRateHint}
          </p>
        )}
        <FieldError id={`${rateId}-error`} message={errors?.taxRate?.message} />
      </td>
      <td className={FEE_TD}>
        {amountHint && (
          <p id={`${id}-hint`} className={`${FEE_BOX} text-ink-secondary text-xs`}>
            {amountHint}
          </p>
        )}
      </td>
      <td className={`${FEE_TD} text-ink-primary text-right whitespace-nowrap ${FEE_NUM}`}>
        <span className={`${FEE_BOX} justify-end`}>
          {typed !== null ? formatMoney(typed, "VND") : "—"}
        </span>
      </td>
    </tr>
  );
}
