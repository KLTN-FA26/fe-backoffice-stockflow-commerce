import { api } from "@/lib/api/client";

import { salesComparisonSchema } from "./print-comparison-schemas";

/** BE `SkuComparisonController.forQuoteLine` (`sales-quotes:READ`). */
export const QUOTE_LINE_PRINT_COMPARISON_PATH = "/quotes/lines/print-comparison";

export const printComparisonKeys = {
  sku: (sku: string) => ["quote-line-print-comparison", sku] as const,
};

/** A quote line's SKU beside the one it revises (C13): 404 CUSTOMER_SKU_NOT_FOUND, 409 CUSTOMER_OWNED_BY_OTHER_SALES. */
export async function fetchLinePrintComparison(sku: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(QUOTE_LINE_PRINT_COMPARISON_PATH, {
    params: { sku },
    signal,
  });
  return salesComparisonSchema.parse(data);
}
