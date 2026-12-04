"use client";

import { QuoteBatchCartonsGrid } from "../form/QuoteBatchCartonsGrid";
import { QuoteFeesEditor } from "../form/QuoteFeesEditor";
import { QuoteShippingBudgetBox } from "../shipping-estimate/QuoteShippingBudgetBox";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";
import type { QuoteShippingBudgetState } from "../shipping-estimate/useQuoteShippingBudget";

/**
 * The shipping-fee part of the quote form, below the lines (VC-1 … VC-5, VC-10), in entry order (GIAO-DIEN §1.1.5): cartons
 * per batch, then the budget box where the surcharges are typed, then the fees (the plate fees typed, the shipping fee the
 * read-only result). The estimate is gated inside the box and never printed on the PDF.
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
      <QuoteShippingBudgetBox form={form} budget={budget} />
      <QuoteFeesEditor form={form} quote={quote} />
    </>
  );
}
