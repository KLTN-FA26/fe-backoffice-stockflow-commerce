"use client";

import { Controller } from "react-hook-form";

import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { MoneyInput } from "@/components/shared/MoneyInput";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/** The surcharge per carton of one line (VC-2): whole VND, typed freely, its error under the box. */
export function SurchargeInputCell({
  form,
  index,
  error,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  error?: string;
}) {
  const id = `surcharge-${index}`;
  return (
    <td className="w-44 px-2 py-1.5 align-top">
      <Controller
        control={form.control}
        name={`lines.${index}.shippingSurchargePerCarton`}
        render={({ field }) => (
          <MoneyInput
            id={id}
            name={field.name}
            ref={field.ref}
            value={field.value ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            aria-label={B.surcharge.inputLabel(index + 1)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        )}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-danger mt-1 text-xs">
          {error}
        </p>
      )}
    </td>
  );
}
