"use client";

import { QuoteBatchCartonsGrid } from "../form/QuoteBatchCartonsGrid";
import { QuoteFeesEditor } from "../form/QuoteFeesEditor";
import { QuoteShippingBudgetBox } from "../shipping-estimate/QuoteShippingBudgetBox";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";
import type { QuoteShippingBudgetState } from "../shipping-estimate/useQuoteShippingBudget";

/**
 * The shipping-fee part of the quote form, below the lines (VC-1 … VC-5, VC-10): cartons per batch, the fees (the
 * shipping fee read-only, derived), and the budget box with the surcharges. The estimate is gated inside the box and
 * never printed on the PDF.
 */
export function QuoteFreightSections({
  form,
  quote,
  budget,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  budget: QuoteShippingBudgetState;
}) {
  return (
    <>
      <QuoteBatchCartonsGrid form={form} />
      <QuoteFeesEditor form={form} quote={quote} />
      <QuoteShippingBudgetBox form={form} budget={budget} isNewQuote={!quote} />
    </>
  );
}
