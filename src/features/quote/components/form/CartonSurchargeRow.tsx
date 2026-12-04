"use client";

import { Controller, useWatch } from "react-hook-form";

import {
  CARTON_SURCHARGE_LABELS as C,
  CARTON_SURCHARGE_REASON_MAX,
} from "@/constants/labels-quote-pricing";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { cartonSurchargeAmount } from "@/features/quote/pricing-selectors";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";

import { MONO } from "../copy";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const TD = "px-3 py-2 align-top";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-danger mt-1 text-xs">
      {message}
    </p>
  );
}

/** One line of the per-carton surcharge (pricing plan §4): the surcharge, the reason the customer reads, the amount. */
export function CartonSurchargeRow({
  form,
  index,
  sku,
  cartons,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  sku: string;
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
      <th scope="row" className={`${TD} text-left font-normal`}>
        <span className="text-ink-primary block">{lineNo}</span>
        <span className={`text-ink-tertiary block text-xs ${MONO}`}>{sku}</span>
      </th>
      <td className={`${TD} pt-4 text-right ${MONO}`}>
        {/^\d+$/.test(cartons ?? "") ? formatNumber(Number(cartons)) : "—"}
      </td>
      <td className={`${TD} w-40`}>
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
      <td className={TD}>
        <Input
          className="h-9"
          id={reasonId}
          maxLength={CARTON_SURCHARGE_REASON_MAX}
          aria-label={C.reasonLabel(lineNo)}
          aria-invalid={reasonError ? true : undefined}
          aria-describedby={reasonError ? `${reasonId}-error` : undefined}
          {...form.register(`lines.${index}.cartonSurchargeReason`, {
            deps: [`lines.${index}.cartonSurchargePerCarton`],
          })}
        />
        <FieldError id={`${reasonId}-error`} message={reasonError} />
      </td>
      <td className={`${TD} pt-4 text-right ${MONO}`}>
        {amount !== null ? formatMoney(amount, "VND") : "—"}
      </td>
    </tr>
  );
}
