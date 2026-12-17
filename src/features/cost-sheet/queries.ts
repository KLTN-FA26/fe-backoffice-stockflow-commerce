/** Cost sheets and cost requests — query keys and hooks. */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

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
import {
  getRequestComparison,
  listCostRequests,
  listQuoteRequestEntries,
  type ListCostRequestParams,
} from "./request-api";

import type { CostRequest, CostSheet } from "./types";

const sheets = createQueryKeys<ListCostSheetParams>("cost-sheets");
const requests = createQueryKeys<ListCostRequestParams>("cost-requests");

/** One root per BE resource; a saved sheet touches both (it may fulfil a request). */
export const costSheetKeys = {
  ...sheets,
  expiring: (days: number | undefined) => [...sheets.all, "expiring", days ?? null] as const,
  ofSku: (sku: string) => [...sheets.all, "sku", sku] as const,
  copyCandidates: (sku: string) => [...sheets.all, "copy-candidates", sku] as const,
  comparison: (id: string) => [...sheets.all, "comparison", id] as const,
  productTypes: ["print-product-types", "options"] as const,
};
export const costRequestKeys = {
  ...requests,
  comparison: (id: string) => [...requests.all, "comparison", id] as const,
  quoteRequest: (id: string) => [...requests.all, "quote-request", id] as const,
};

export const useCostSheets = createListQuery<CostSheet, ListCostSheetParams>(
  sheets,
  listCostSheets,
);
export const useCostSheet = createDetailQuery<CostSheet>(sheets, getCostSheet);
export const useCostRequests = createListQuery<CostRequest, ListCostRequestParams>(
  requests,
  listCostRequests,
);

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

/** `kind` picks the endpoint: the sheet's or the request's view of the same comparison. */
export function useCostComparison(kind: "sheet" | "request", id: string, enabled: boolean) {
  const key = kind === "sheet" ? costSheetKeys.comparison(id) : costRequestKeys.comparison(id);
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      kind === "sheet" ? getSheetComparison(id, signal) : getRequestComparison(id, signal),
    ...QUERY_TIMES.detail,
    enabled,
  });
}

export function useQuoteRequestEntries(quoteRequestId: string, enabled: boolean) {
  return useQuery({
    queryKey: costRequestKeys.quoteRequest(quoteRequestId),
    queryFn: ({ signal }) => listQuoteRequestEntries(quoteRequestId, signal),
    ...QUERY_TIMES.detail,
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
