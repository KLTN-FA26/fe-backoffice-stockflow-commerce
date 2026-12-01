/**
 * Shipping budget of a quote — hooks (HOP-DONG-API shipping-fee-2026-12-01 §3.3). Keys live under `quoteKeys.all`, so
 * every quote action (a send records a snapshot) refreshes the detail card too. Callers gate on the permission codes; a
 * hook with `enabled: false` makes no request.
 */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";

import { quoteKeys } from "./queries";
import { estimateShippingBudget, getQuoteShippingEstimates } from "./shipping-estimate-api";

export const shippingEstimateKeys = {
  all: [...quoteKeys.all, "shipping-estimates"] as const,
  quotes: () => [...shippingEstimateKeys.all, "quote"] as const,
  ofQuote: (quoteId: string) => [...shippingEstimateKeys.quotes(), quoteId] as const,
};

/** Q4 for the quote's detail card. */
export function useQuoteShippingEstimates(quoteId: string, enabled: boolean) {
  return useQuery({
    queryKey: shippingEstimateKeys.ofQuote(quoteId),
    queryFn: ({ signal }) => getQuoteShippingEstimates(quoteId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/**
 * Q3: a stored run (with `quoteId`) becomes the quote's `freight` and the card's latest, hence `quoteKeys.all` (the
 * detail and the estimates under it). Errors stay in the box.
 */
export const useEstimateShippingBudget = createMutation(estimateShippingBudget, {
  invalidate: [quoteKeys.all],
  showErrorToast: false,
});
