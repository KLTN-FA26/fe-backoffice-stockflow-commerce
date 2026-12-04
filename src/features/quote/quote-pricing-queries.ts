/**
 * Quote pricing — hook of the read in `quote-pricing-api` (pricing plan 2026-12-03 §3). Keys live under
 * `quoteKeys.all`. Callers gate on the permission codes; a hook with `enabled: false` makes no request.
 */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { quoteKeys } from "./queries";
import { lookupPlateFeeDefault } from "./quote-pricing-api";

export const quotePricingKeys = {
  all: [...quoteKeys.all, "pricing"] as const,
  plateDefault: (sku: string) => [...quotePricingKeys.all, "plate-default", sku] as const,
};

/** The plate fee's default for one SKU. */
export function usePlateFeeDefault(sku: string, enabled: boolean) {
  return useQuery({
    queryKey: quotePricingKeys.plateDefault(sku),
    queryFn: ({ signal }) => lookupPlateFeeDefault(sku, signal),
    enabled: enabled && sku !== "",
    ...QUERY_TIMES.detail,
  });
}
