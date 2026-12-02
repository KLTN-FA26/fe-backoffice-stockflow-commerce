"use client";

import { QuoteBatchCartonsGrid } from "../form/QuoteBatchCartonsGrid";
import { QuoteFeesEditor } from "../form/QuoteFeesEditor";

import { QuoteSurchargeBox } from "./QuoteSurchargeBox";

import type { UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

/**
 * The shipping-fee part of the quote form, below the lines (VC-1 … VC-5, VC-10): cartons per batch, the fees (the
 * shipping fee read-only, derived), and the surcharges that make it.
 */
export function QuoteFreightSections({
  form,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
}) {
  return (
    <>
      <QuoteBatchCartonsGrid form={form} />
      <QuoteFeesEditor form={form} quote={quote} />
      <QuoteSurchargeBox form={form} />
    </>
  );
}
