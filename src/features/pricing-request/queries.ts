/** Yêu cầu xin giá và đổi phương án — query keys và hooks. */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";

import {
  getPricingRequest,
  getPricingRequestCounts,
  getPricingRequestPrefill,
  getRoutingView,
  listPricingRequests,
  type ListPricingRequestParams,
} from "./api";
import { getRouteChange, listRouteChanges, type ListRouteChangeParams } from "./route-change-api";

import type { PricingRequestCreateSource } from "@/constants/routes";
import type { PricingRequestRow, RouteChange } from "./types";

const requests = createQueryKeys<ListPricingRequestParams>(QUERY_ROOTS.pricingRequests[0]);
const changes = createQueryKeys<ListRouteChangeParams>(QUERY_ROOTS.routeChanges[0]);

export const pricingRequestKeys = {
  ...requests,
  counts: (mine: boolean) => [...requests.all, "counts", mine] as const,
  prefill: (source: PricingRequestCreateSource) => [...requests.all, "prefill", source] as const,
  routing: (id: string) => [...requests.all, "routing", id] as const,
};
export const routeChangeKeys = {
  ...changes,
  ofRequest: (pricingRequestId: string) => [...changes.all, "request", pricingRequestId] as const,
};

export const usePricingRequests = createListQuery<PricingRequestRow, ListPricingRequestParams>(
  requests,
  listPricingRequests,
);
export const usePricingRequest = createDetailQuery(requests, getPricingRequest);
export const useRouteChanges = createListQuery<RouteChange, ListRouteChangeParams>(
  changes,
  listRouteChanges,
);
export const useRouteChange = createDetailQuery(changes, getRouteChange);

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

export function useRoutingView(id: string, enabled: boolean) {
  return useQuery({
    queryKey: pricingRequestKeys.routing(id),
    queryFn: ({ signal }) => getRoutingView(id, signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}

/** The route change history of one request (§5 `GET /pricing-requests/{id}/route-changes`, via the list's filter). */
export function useRequestRouteChanges(pricingRequestId: string, enabled: boolean) {
  return useQuery({
    queryKey: routeChangeKeys.ofRequest(pricingRequestId),
    queryFn: ({ signal }) => listRouteChanges({ pricingRequestId, size: 50 }, signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}
