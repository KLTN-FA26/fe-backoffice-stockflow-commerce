"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FEE_LABELS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { PLATE_FEE_LABELS as P } from "@/constants/labels-quote-pricing";
import { formatMoney } from "@/lib/format/money";
import { fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { CELL } from "@/components/shared/column-helpers";
import { Input } from "@/components/ui/input";

import { FEE_BOX, FEE_HINT, FEE_NUM, FEE_TD } from "./fee-cell-classes";
import { PlateFeeFacts } from "./PlateFeeFacts";

import type { UseFormReturn } from "react-hook-form";
import type { PlateFeeCheck, QuoteFormValues } from "@/features/quote/types";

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
 * amount and its own VAT rate. The default plate fee table is gone (BE V20270420002110): the quote's price check
 * (`priceCheck.plateFees`) says whether a fee is due and its floor; the BE applies its default to an empty rate.
 */
export function PlateFeeRow({
  form,
  index,
  sku,
  check,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  sku: string;
  /** The BE's plate fee check of the SKU (saved quote only; a new quote learns it at its first save). */
  check?: PlateFeeCheck;
}) {
  const [amount, taxRate] = useWatch({
    control: form.control,
    name: [`plateFees.${index}.amount`, `plateFees.${index}.taxRate`],
  });
  const errors = form.formState.errors.plateFees?.[index];
  const id = `plate-fee-${index}`;
  const rateId = `plate-fee-rate-${index}`;

  // BE `QuoteService.fees`: a REQUIRED fee left blank is filled with the plate floor.
  const amountHint =
    amount === ""
      ? check?.decision === "REQUIRED"
        ? PL.plate.blankTakesFloor
        : QUOTE_FORM_LABELS.fees.plateHint
      : undefined;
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
        {check && <PlateFeeFacts check={check} />}
      </td>
      <td className={`${FEE_TD} text-right whitespace-nowrap ${CELL.number}`}>
        <span className={`${FEE_BOX} justify-end`}>
          {typed !== null ? formatMoney(typed, "VND") : "—"}
        </span>
      </td>
    </tr>
  );
}
