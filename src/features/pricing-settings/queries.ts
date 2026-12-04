import { useQuery } from "@tanstack/react-query";

import { PRICING_KEYS as K } from "@/constants/pricing-settings";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getPlateChanges, getPlateFees, getThreshold, getThresholdChanges } from "./api";

export const pricingKeys = {
  all: [K.root] as const,
  threshold: () => [K.root, K.threshold] as const,
  plates: () => [K.root, K.plateFees] as const,
  changes: (kind: string, page: number, size: number) =>
    [K.root, K.changes, kind, page, size] as const,
};
export const useThreshold = (enabled: boolean) =>
  useQuery({
    queryKey: pricingKeys.threshold(),
    queryFn: ({ signal }) => getThreshold(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
export const usePlateFees = (enabled: boolean) =>
  useQuery({
    queryKey: pricingKeys.plates(),
    queryFn: ({ signal }) => getPlateFees(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
export const useThresholdChanges = (page: number, size: number) =>
  useQuery({
    queryKey: pricingKeys.changes(K.threshold, page, size),
    queryFn: ({ signal }) => getThresholdChanges(page, size, signal),
    ...QUERY_TIMES.list,
  });
export const usePlateChanges = (page: number, size: number) =>
  useQuery({
    queryKey: pricingKeys.changes(K.plateFees, page, size),
    queryFn: ({ signal }) => getPlateChanges(page, size, signal),
    ...QUERY_TIMES.list,
  });
