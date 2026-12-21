/** Yêu cầu xin giá — query keys và hooks. */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";

import {
  getPricingRequest,
  getPricingRequestCounts,
  getPricingRequestPrefill,
  listPricingRequests,
  type ListPricingRequestParams,
} from "./api";

import type { PricingRequestCreateSource } from "@/constants/routes";
import type { PricingRequestRow } from "./types";

const requests = createQueryKeys<ListPricingRequestParams>(QUERY_ROOTS.pricingRequests[0]);

export const pricingRequestKeys = {
  ...requests,
  counts: (mine: boolean) => [...requests.all, "counts", mine] as const,
  prefill: (source: PricingRequestCreateSource) => [...requests.all, "prefill", source] as const,
};

export const usePricingRequests = createListQuery<PricingRequestRow, ListPricingRequestParams>(
  requests,
  listPricingRequests,
);
export const usePricingRequest = createDetailQuery(requests, getPricingRequest);

export function usePricingRequestCounts(mine: boolean, enabled: boolean) {
  return useQuery({
    queryKey: pricingRequestKeys.counts(mine),
    queryFn: ({ signal }) => getPricingRequestCounts(mine, signal),
    ...QUERY_TIMES.list,
    enabled,
  });
}

/** Writes nothing; no retry on a refusal (422 PRICING_REQUEST_SOURCE_INVALID says why). */
export function usePricingRequestPrefill(source: PricingRequestCreateSource, enabled: boolean) {
  return useQuery({
    queryKey: pricingRequestKeys.prefill(source),
    queryFn: ({ signal }) => getPricingRequestPrefill(source, signal),
    ...QUERY_TIMES.detail,
    retry: false,
    enabled,
  });
}
