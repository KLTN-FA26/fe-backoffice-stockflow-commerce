"use client";

import { useWatch } from "react-hook-form";

import { toQuoteFormValues } from "@/features/quote/form-values";
import { sameMoney, typedMoney } from "@/features/quote/typed-money";

import { QuoteBatchAmounts } from "../detail/QuoteBatchAmounts";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

/**
 * "Theo đợt giao" on a draft being edited. The money of a batch is the BE's at the last save and is not worked out here, so
 * it shows only while what is typed is still that save's: next to a total that has moved on it would be a second, older set
 * of figures.
 */
export function QuoteBatchesPreview({
  form,
  quote,
  suggestedOf,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote: Quote;
  suggestedOf?: (index: number) => number | null;
}) {
  const [lines, plateFees, removedOrderLineIds] = useWatch({
    control: form.control,
    name: ["lines", "plateFees", "removedOrderLineIds"],
  });
  const typed = typedMoney({ lines, plateFees, removedOrderLineIds }, quote, suggestedOf);
  const saved = typedMoney(toQuoteFormValues(quote), quote, suggestedOf);
  return <QuoteBatchAmounts quote={quote} amountsHold={sameMoney(typed, saved)} />;
}
