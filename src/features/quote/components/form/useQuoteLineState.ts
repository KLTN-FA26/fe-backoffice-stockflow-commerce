"use client";
import { useWatch } from "react-hook-form";

import { formLineAmount } from "../../carton-price";

import type { QuoteFormValues } from "../../types";
import type { UseFormReturn } from "react-hook-form";

/** One line of the form as it stands: its values, total units and preview amount (carton price, else the suggestion). */
export function useQuoteLineState(
  form: UseFormReturn<QuoteFormValues>,
  index: number,
  unitsPerCarton: number | null,
  /** The BE's suggested carton price of the line, shown when the box is still blank. */
  suggestedCartonPrice: number | null = null,
) {
  const line = useWatch({ control: form.control, name: `lines.${index}` });
  const cartons = Number(line?.cartons);
  const units = unitsPerCarton && cartons > 0 ? cartons * unitsPerCarton : null;
  const amount = line ? formLineAmount(line, suggestedCartonPrice) : null;
  return { line, units, amount };
}
