/** Cost sheets and the costing of a pricing request — query keys and hooks. */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";

import {
  getSheetComparison,
  getCostSheet,
  listCopyCandidates,
  listCostSheets,
  listExpiringSheets,
  listPrintProductTypes,
  listSheetsOfSku,
  type ListCostSheetParams,
} from "./api";
import { getCostingFacts, getCostingQueueHead, getPricingCosts } from "./pricing-api";

import type { CostSheet } from "./types";

const sheets = createQueryKeys<ListCostSheetParams>("cost-sheets");

/** One root per BE resource. */
export const costSheetKeys = {
  ...sheets,
  expiring: (days: number | undefined) => [...sheets.all, "expiring", days ?? null] as const,
  ofSku: (sku: string) => [...sheets.all, "sku", sku] as const,
  copyCandidates: (sku: string) => [...sheets.all, "copy-candidates", sku] as const,
  comparison: (id: string) => [...sheets.all, "comparison", id] as const,
  productTypes: ["print-product-types", "options"] as const,
};
/**
 * The costing screen reads the pricing request's sub-resources (§4.1, §4.3). A cost entry or a return refreshes the
 * pricing request feature's root (`QUERY_ROOTS.pricingRequests`) so its lists and detail follow; the costing keys sit
 * under their own root so this feature never reads that one's cache shapes.
 */
export const costingKeys = {
  all: ["pricing-costing"] as const,
  facts: (id: string) => ["pricing-costing", "facts", id] as const,
  costs: (id: string) => ["pricing-costing", "costs", id] as const,
  /** Under the pricing requests' root: whatever moves a request reads its queue again. */
  queueHead: [...QUERY_ROOTS.pricingRequests, "costing-queue-head"] as const,
};

export const useCostSheets = createListQuery<CostSheet, ListCostSheetParams>(
  sheets,
  listCostSheets,
);
export const useCostSheet = createDetailQuery<CostSheet>(sheets, getCostSheet);

export function useExpiringSheets(days: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: costSheetKeys.expiring(days),
    queryFn: ({ signal }) => listExpiringSheets(days, signal),
    ...QUERY_TIMES.list,
    enabled,
  });
}

export function useSheetsOfSku(sku: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: costSheetKeys.ofSku(sku ?? ""),
    queryFn: ({ signal }) => listSheetsOfSku(sku ?? "", signal),
    ...QUERY_TIMES.detail,
    enabled: enabled && !!sku,
  });
}

export function useCopyCandidates(sku: string, enabled: boolean) {
  return useQuery({
    queryKey: costSheetKeys.copyCandidates(sku),
    queryFn: ({ signal }) => listCopyCandidates(sku, signal),
    ...QUERY_TIMES.detail,
    enabled: enabled && sku !== "",
  });
}

export function useSheetComparison(id: string, enabled: boolean) {
  return useQuery({
    queryKey: costSheetKeys.comparison(id),
    queryFn: ({ signal }) => getSheetComparison(id, signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}

export function useCostingFacts(id: string, enabled = true) {
  return useQuery({
    queryKey: costingKeys.facts(id),
    queryFn: ({ signal }) => getCostingFacts(id, signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}

export function usePricingCosts(id: string, enabled: boolean) {
  return useQuery({
    queryKey: costingKeys.costs(id),
    queryFn: ({ signal }) => getPricingCosts(id, signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}

export function useCostingQueueHead(enabled: boolean) {
  return useQuery({
    queryKey: costingKeys.queueHead,
    queryFn: ({ signal }) => getCostingQueueHead(signal),
    ...QUERY_TIMES.list,
    enabled,
  });
}

/** Options of the type filter — only for those who read print methods (the call would 403 otherwise). */
export function usePrintProductTypes(enabled: boolean) {
  return useQuery({
    queryKey: costSheetKeys.productTypes,
    queryFn: ({ signal }) => listPrintProductTypes(signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}
