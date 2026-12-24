"use client";

import { Controller, useWatch } from "react-hook-form";

import {
  CARTON_SURCHARGE_LABELS as C,
  CARTON_SURCHARGE_REASON_MAX,
} from "@/constants/labels-quote-pricing";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { cartonSurchargeAmount } from "@/features/quote/pricing-selectors";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { CELL } from "@/components/shared/column-helpers";
import { Input } from "@/components/ui/input";

import { FEE_BOX, FEE_TD } from "./fee-cell-classes";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const F = QUOTE_FORM_LABELS.fees;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-danger mt-1 text-xs">
      {message}
    </p>
  );
}

/**
 * "Phụ phí" of one line, a row of the fee table under its SKU (pricing plan 2026-12-03 §4, flow audit round 2
 * B4): a surcharge per carton (e.g. an order of few cartons) and the reason the customer reads, both or neither; the
 * amount is surcharge × the line's cartons. On save the BE derives one CARTON_SURCHARGE fee line per SKU, at the goods
 * line's VAT; this is not the shipping surcharge (that one makes the shipping fee).
 */
export function CartonSurchargeRow({
  form,
  index,
  cartons,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  cartons: string | undefined;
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
      <th scope="row" className={`${FEE_TD} text-ink-primary text-left font-normal`}>
        <span className={FEE_BOX}>{C.title}</span>
      </th>
      <td className={FEE_TD}>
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
              aria-label={C.perCartonLabel(lineNo)}
              aria-invalid={perError ? true : undefined}
              aria-describedby={perError ? `${perId}-error` : undefined}
            />
          )}
        />
        <FieldError id={`${perId}-error`} message={perError} />
      </td>
      <td className={`${FEE_TD} text-right whitespace-nowrap ${CELL.number}`}>
        <span className={`${FEE_BOX} justify-end`}>
          {/^\d+$/.test(cartons ?? "") ? F.cartons(formatNumber(Number(cartons))) : "—"}
        </span>
      </td>
      <td className={`${FEE_TD} text-ink-secondary text-right text-xs`}>
        <span className={`${FEE_BOX} justify-end`}>{F.vatOfLine}</span>
      </td>
      <td className={FEE_TD}>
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
        <FieldError id={`${reasonId}-error`} message={reasonError} />
      </td>
      <td className={`${FEE_TD} text-right whitespace-nowrap ${CELL.number}`}>
        <span className={`${FEE_BOX} justify-end`}>
          {amount !== null ? formatMoney(amount, "VND") : "—"}
        </span>
      </td>
    </tr>
  );
}
