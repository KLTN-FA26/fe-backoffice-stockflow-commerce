import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getPriceReviewMargins } from "./price-review-api";
import { quoteKeys } from "./queries";

/**
 * Under `quoteKeys.all`: every quote mutation (a decision, an edit, a resend) refreshes the margins with the quote.
 */
export const priceReviewMarginsKey = (quoteId: string) =>
  [...quoteKeys.all, "price-review-margins", quoteId] as const;

/**
 * The Sales Manager's margins of a quote's latest review. `enabled` carries `sales-quote-price-approvals:APPROVE` (the
 * BE answers 403 to anyone else) and that the quote has a review (409 otherwise). Backend phải re-check.
 */
export function usePriceReviewMargins(quoteId: string, enabled: boolean) {
  return useQuery({
    queryKey: priceReviewMarginsKey(quoteId),
    queryFn: ({ signal }) => getPriceReviewMargins(quoteId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
