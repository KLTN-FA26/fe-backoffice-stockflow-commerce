import { useQuery } from "@tanstack/react-query";

import { FREIGHT_DISTANCE_KEYS as K } from "@/constants/freight-distance";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getDistancePolicy, getDistanceVersions } from "./distance-api";

export const distanceKeys = {
  all: [K.freight] as const,
  policy: () => [K.freight, K.policy] as const,
  versions: (page: number, size: number) => [K.freight, K.versions, page, size] as const,
};
export const useDistancePolicy = (enabled: boolean) =>
  useQuery({
    queryKey: distanceKeys.policy(),
    queryFn: ({ signal }) => getDistancePolicy(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
export const useDistanceVersions = (page: number, size: number) =>
  useQuery({
    queryKey: distanceKeys.versions(page, size),
    queryFn: ({ signal }) => getDistanceVersions(page, size, signal),
    ...QUERY_TIMES.list,
  });
