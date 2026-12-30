"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FEE_LABELS } from "@/constants";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { PLATE_FEE_LABELS as P } from "@/constants/labels-quote-pricing";

import { formatMoney } from "@/lib/format/money";

import { plateFeeAmount } from "@/features/quote/plate-work-selectors";

import { fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";

import { LINE_CELL, LINE_FIGURE, LINE_SUB } from "./line-cell-classes";
import { LineFieldError } from "./LineFieldError";
import { VerdictText } from "./LineVerdictText";
import { PlateFeeBand, PlateFeeName } from "./PlateFeeFacts";

import type { UseFormReturn } from "react-hook-form";
import type { PlateFeeCheck, QuoteFormValues } from "@/features/quote/types";

/** The fee's own VAT rate (pricing plan §3); left blank the BE applies its default at the save. */
function PlateFeeRate({
  form,
  index,
  sku,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  sku: string;
}) {
  const id = `plate-fee-rate-${index}`;
  const error = form.formState.errors.plateFees?.[index]?.taxRate?.message;
  return (
    <>
      <div className="relative">
        <Input
          className={`${FORM_INPUT_CLASS} px-2 pr-6 text-right tabular-nums`}
          aria-label={P.taxRateOf(sku)}
          inputMode="decimal"
          {...fieldA11y(id, error, true)}
          {...form.register(`plateFees.${index}.taxRate`)}
        />
        <span
          aria-hidden="true"
          className="text-ink-secondary pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs"
        >
          %
        </span>
      </div>
      {/* Too narrow a column for the words: the totals say "tính khi lưu" when the rate is blank. */}
      <span id={`${id}-hint`} className="sr-only">
        {P.taxRateHint}
      </span>
      <LineFieldError id={`${id}-error`} message={error} end />
    </>
  );
}

/**
 * One plate fee, a row under its product (14 BR-17; pricing plan 2026-12-03 §3, flow audit round 2 B5): charged once, with
 * its own VAT rate. The quote's price check (`priceCheck.plateFees`, ADR-0021) says whether a fee is due, the plates to
 * make and the floor.
 */
export function PlateFeeRow({
  form,
  index,
  sku,
  check,
  named = false,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  sku: string;
  /** The BE's plate fee check of the SKU (saved quote only; a new quote learns it at its first save). */
  check?: PlateFeeCheck;
  /** The row stands under no line of its SKU: it then says whose fee it is. */
  named?: boolean;
}) {
  const amount = useWatch({ control: form.control, name: `plateFees.${index}.amount` });
  const error = form.formState.errors.plateFees?.[index]?.amount?.message;
  const id = `plate-fee-${index}`;
  // BE `QuoteService.fees`: a REQUIRED fee left blank is filled with the plate floor.
  const hint =
    amount === ""
      ? check?.decision === "REQUIRED"
        ? PL.plate.blankTakesFloor
        : QUOTE_FORM_LABELS.fees.plateHint
      : undefined;
  const charged = plateFeeAmount(amount, check);
  // The BE checked the amount of the last save: another one typed since has no verdict until the next save.
  const verdict =
    charged !== null && charged === check?.amount && check.verdict !== "UNKNOWN"
      ? check.verdict
      : null;
  return (
    <tr>
      <PlateFeeName check={check} sku={named ? sku : undefined} />
      <td className={LINE_CELL}>
        <span className={LINE_FIGURE}>{D.once}</span>
      </td>
      <td className={LINE_CELL}>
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
              className="font-sans"
              aria-label={`${QUOTE_FEE_LABELS.PLATE_FEE} — ${sku}`}
              {...fieldA11y(id, error, !!hint)}
            />
          )}
        />
        {hint && (
          <p id={`${id}-hint`} className={LINE_SUB}>
            {hint}
          </p>
        )}
        {verdict && (
          <p className="text-right leading-4">
            <VerdictText verdict={verdict} />
          </p>
        )}
        <LineFieldError id={`${id}-error`} message={error} end />
      </td>
      <PlateFeeBand check={check} />
      <td className={LINE_CELL}>
        <PlateFeeRate form={form} index={index} sku={sku} />
      </td>
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-primary`}>
          {charged !== null ? formatMoney(charged, "VND") : "—"}
        </span>
      </td>
    </tr>
  );
}
