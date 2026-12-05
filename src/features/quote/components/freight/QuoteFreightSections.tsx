"use client";

import { QuoteBatchCartonsGrid } from "../form/QuoteBatchCartonsGrid";
import { QuoteFeesEditor } from "../form/QuoteFeesEditor";
import { QuoteShippingBudgetBox } from "../shipping-estimate/QuoteShippingBudgetBox";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { CustomerSku, Quote, QuoteFormValues } from "@/features/quote/types";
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
  shippingStep,
  progress,
  skus,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  /** The customer's own SKUs: the product names heading the fee table's groups. */
  skus?: readonly CustomerSku[];
  budget: QuoteShippingBudgetState;
  shippingStep: number;
  progress?: ReactNode;
}) {
  return (
    <>
      <QuoteBatchCartonsGrid form={form} step={shippingStep - 1} />
      <QuoteShippingBudgetBox form={form} budget={budget} step={shippingStep} progress={progress} />
      <QuoteFeesEditor form={form} quote={quote} skus={skus} step={shippingStep + 1} />
    </>
  );
}
