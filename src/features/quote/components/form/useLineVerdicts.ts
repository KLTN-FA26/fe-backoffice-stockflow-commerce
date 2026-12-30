"use client";

import { useWatch } from "react-hook-form";

import type { UseFormReturn } from "react-hook-form";
import type { LinePriceVerdict } from "@/features/quote/selectors";
import type { Quote, QuoteFormValues } from "@/features/quote/types";
import type { DraftPriceCheck } from "./useLinePriceCheck";

export interface LineVerdictRow {
  lineNo: number;
  sku: string;
  name: string | null;
  verdict: LinePriceVerdict;
}

/**
 * Every line that names a SKU with its verdict from the draft's one price check (`useDraftPriceCheck`) — for the warnings
 * beside the totals and the send button's label. A line the check has not measured (no whole cartons, no answer yet) reads
 * "unknown".
 */
export function useLineVerdicts(
  form: UseFormReturn<QuoteFormValues>,
  priceCheck: DraftPriceCheck,
  quote: Quote,
): LineVerdictRow[] {
  const lines = useWatch({ control: form.control, name: "lines" });
  const bySku = new Map(quote.lines.map((line) => [line.sku.trim().toUpperCase(), line]));
  return (lines ?? []).flatMap((line, index) => {
    const sku = line.sku?.trim().toUpperCase() ?? "";
    if (!sku) return [];
    const saved = bySku.get(sku);
    const name = saved?.designName ?? saved?.productName ?? null;
    return [
      {
        lineNo: index + 1,
        sku,
        name: name && name !== sku ? name : null,
        verdict: priceCheck.lineAt(index).verdict,
      },
    ];
  });
}
