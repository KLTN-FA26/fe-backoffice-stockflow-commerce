import { useQuery } from "@tanstack/react-query";

import { PRICING_KEYS as K } from "@/constants/pricing-settings";

import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  getDistancePolicy,
  getDistanceVersions,
  getOriginChanges,
  getOrigins,
} from "./distance-api";

export const distanceKeys = {
  all: [K.freight] as const,
  policy: () => [K.freight, K.policy] as const,
  origins: () => [K.freight, K.origins] as const,
  originChanges: () => [K.freight, K.originChanges] as const,
  versions: (page: number, size: number) => [K.freight, K.versions, page, size] as const,
};
export const useDistancePolicy = (enabled: boolean) =>
  useQuery({
    queryKey: distanceKeys.policy(),
    queryFn: ({ signal }) => getDistancePolicy(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
export const useOrigins = (enabled: boolean) =>
  useQuery({
    queryKey: distanceKeys.origins(),
    queryFn: ({ signal }) => getOrigins(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
export const useOriginChanges = () =>
  useQuery({
    queryKey: distanceKeys.originChanges(),
    queryFn: ({ signal }) => getOriginChanges(signal),
    ...QUERY_TIMES.list,
  });
export const useDistanceVersions = (page: number, size: number) =>
  useQuery({
    queryKey: distanceKeys.versions(page, size),
    queryFn: ({ signal }) => getDistanceVersions(page, size, signal),
    ...QUERY_TIMES.list,
  });
