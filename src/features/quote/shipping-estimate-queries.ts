/**
 * Sales shipping estimate — hooks (HOP-DONG-API-2 §C5). Keys live under `quoteKeys.all`, so every quote action (a send
 * records a snapshot) refreshes the detail card too. Callers gate on the permission codes; a hook with `enabled: false`
 * makes no request.
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";

import { quoteKeys } from "./queries";
import {
  estimateShippingTotals,
  estimateShippingVehicles,
  getQuoteShippingEstimates,
} from "./shipping-estimate-api";

import type { ShippingEstimateLine } from "./shipping-estimate-schemas";

export const shippingEstimateKeys = {
  all: [...quoteKeys.all, "shipping-estimates"] as const,
  totals: (lines: readonly ShippingEstimateLine[]) =>
    [...shippingEstimateKeys.all, "totals", lines] as const,
  quotes: () => [...shippingEstimateKeys.all, "quote"] as const,
  ofQuote: (quoteId: string) => [...shippingEstimateKeys.quotes(), quoteId] as const,
};

/** SE1 for the lines as they stand (the caller debounces them); keeps the last numbers while the next ones load. */
export function useShippingTotals(lines: readonly ShippingEstimateLine[], enabled: boolean) {
  return useQuery({
    queryKey: shippingEstimateKeys.totals(lines),
    queryFn: ({ signal }) => estimateShippingTotals(lines, signal),
    enabled: enabled && lines.length > 0,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.detail,
  });
}

/** SE3 for the quote's detail card. */
export function useQuoteShippingEstimates(quoteId: string, enabled: boolean) {
  return useQuery({
    queryKey: shippingEstimateKeys.ofQuote(quoteId),
    queryFn: ({ signal }) => getQuoteShippingEstimates(quoteId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** SE2: a stored run (with `quoteId`) shows up on the detail card, hence the invalidation. Errors stay in the box. */
export const useEstimateShippingVehicles = createMutation(estimateShippingVehicles, {
  invalidate: [shippingEstimateKeys.quotes()],
  showErrorToast: false,
});
