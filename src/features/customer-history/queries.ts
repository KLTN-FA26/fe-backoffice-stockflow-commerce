import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getCustomerHistory, getCustomerHistoryMargins } from "./api";

const sorted = (skus: readonly string[]) => [...skus].sort();

export const customerHistoryKeys = {
  all: ["customer-history"] as const,
  summary: (customerId: string, skus: readonly string[]) =>
    [...customerHistoryKeys.all, customerId, "summary", sorted(skus)] as const,
  margins: (customerId: string, skus: readonly string[]) =>
    [...customerHistoryKeys.all, customerId, "margins", sorted(skus)] as const,
};

/** `enabled` false without `sales-customer-history:READ`: not asked, so no 403. */
export function useCustomerHistory(customerId: string, skus: readonly string[], enabled = true) {
  return useQuery({
    queryKey: customerHistoryKeys.summary(customerId, skus),
    queryFn: ({ signal }) => getCustomerHistory(customerId, skus, signal),
    enabled: enabled && !!customerId,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.detail,
  });
}

/** `enabled` false without `sales-customer-history-margins:READ`: the margins are never asked for. */
export function useCustomerHistoryMargins(
  customerId: string,
  skus: readonly string[],
  enabled: boolean,
) {
  return useQuery({
    queryKey: customerHistoryKeys.margins(customerId, skus),
    queryFn: ({ signal }) => getCustomerHistoryMargins(customerId, skus, signal),
    enabled: enabled && !!customerId,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.detail,
  });
}
