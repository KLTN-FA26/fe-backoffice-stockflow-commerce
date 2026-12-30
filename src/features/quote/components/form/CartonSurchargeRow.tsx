"use client";

import { X } from "lucide-react";
import { Controller, useWatch } from "react-hook-form";

import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import {
  CARTON_SURCHARGE_LABELS as C,
  CARTON_SURCHARGE_REASON_MAX,
} from "@/constants/labels-quote-pricing";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { cartonSurchargeAmount } from "@/features/quote/pricing-selectors";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { LINE_BOX, LINE_CELL, LINE_FIGURE } from "./line-cell-classes";
import { LineFieldError } from "./LineFieldError";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/**
 * "Phụ phí" of one line, a row under its product (pricing plan 2026-12-03 §4, flow audit round 2 B4): a surcharge per
 * carton (e.g. an order of few cartons) and the reason the customer reads, both or neither; the amount is surcharge × the
 * line's cartons, taxed as the goods (`taxRate`). On save the BE derives one CARTON_SURCHARGE fee line per SKU.
 */
export function CartonSurchargeRow({
  form,
  index,
  cartons,
  taxRate,
  autoFocus,
  onRemove,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  cartons: string | undefined;
  /** The goods line's VAT, null until the BE has given it one. */
  taxRate: number | null;
  autoFocus: boolean;
  onRemove: () => void;
}) {
  const lineNo = index + 1;
  const errors = form.formState.errors.lines?.[index];
  const perError = errors?.cartonSurchargePerCarton?.message;
  const reasonError = errors?.cartonSurchargeReason?.message;
  const perId = `carton-surcharge-${index}`;
  const reasonId = `carton-surcharge-reason-${index}`;
  const perCarton = useWatch({
    control: form.control,
    name: `lines.${index}.cartonSurchargePerCarton`,
  });
  const amount = cartonSurchargeAmount(perCarton, cartons);
  return (
    <tr>
      <td className={LINE_CELL} />
      <th scope="row" className={`${LINE_CELL} text-ink-primary text-left font-normal`}>
        <span className={`${LINE_BOX} gap-1`}>
          {C.title}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-ink-secondary"
            aria-label={D.surcharge.remove(lineNo)}
            title={D.surcharge.remove(lineNo)}
            onClick={onRemove}
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </span>
      </th>
      <td className={LINE_CELL}>
        <span className={LINE_FIGURE}>
          {/^\d+$/.test(cartons ?? "") ? D.cartons(formatNumber(Number(cartons))) : "—"}
        </span>
      </td>
      <td className={LINE_CELL}>
        <Controller
          control={form.control}
          name={`lines.${index}.cartonSurchargePerCarton`}
          // Both or neither: a change to one re-checks the other, so a stale "reason required" does not linger.
          rules={{ deps: [`lines.${index}.cartonSurchargeReason`] }}
          render={({ field }) => (
            <MoneyInput
              id={perId}
              name={field.name}
              ref={field.ref}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              autoFocus={autoFocus}
              className="font-sans"
              aria-label={C.perCartonLabel(lineNo)}
              aria-invalid={perError ? true : undefined}
              aria-describedby={perError ? `${perId}-error` : undefined}
            />
          )}
        />
        <LineFieldError id={`${perId}-error`} message={perError} end />
      </td>
      {/* No floor and no suggestion for a surcharge: its reason stands there, right after the amount it explains. */}
      <td className={LINE_CELL} colSpan={2}>
        <Input
          className={FORM_INPUT_CLASS}
          id={reasonId}
          maxLength={CARTON_SURCHARGE_REASON_MAX}
          placeholder={C.columns.reason}
          aria-label={C.reasonLabel(lineNo)}
          aria-invalid={reasonError ? true : undefined}
          aria-describedby={reasonError ? `${reasonId}-error` : undefined}
          {...form.register(`lines.${index}.cartonSurchargeReason`, {
            deps: [`lines.${index}.cartonSurchargePerCarton`],
          })}
        />
        <LineFieldError id={`${reasonId}-error`} message={reasonError} />
      </td>
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-secondary`}>
          {taxRate !== null ? `${taxRate}%` : QUOTE_FORM_LABELS.fees.vatOfLine}
        </span>
      </td>
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-primary`}>
          {amount !== null ? formatMoney(amount, "VND") : "—"}
        </span>
      </td>
    </tr>
  );
}
