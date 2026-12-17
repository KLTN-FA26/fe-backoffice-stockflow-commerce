import { useQuery } from "@tanstack/react-query";

import { MARGIN_POLICY_KEYS as K } from "@/constants/margin-policy";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getMarginChanges, getMarginPolicy } from "./api";

export const marginPolicyKeys = {
  all: [K.root] as const,
  policy: () => [K.root, K.policy] as const,
  changes: (page: number, size: number) => [K.root, K.changes, page, size] as const,
};

export const useMarginPolicy = () =>
  useQuery({
    queryKey: marginPolicyKeys.policy(),
    queryFn: ({ signal }) => getMarginPolicy(signal),
    ...QUERY_TIMES.detail,
  });

export const useMarginChanges = (page: number, size: number) =>
  useQuery({
    queryKey: marginPolicyKeys.changes(page, size),
    queryFn: ({ signal }) => getMarginChanges(page, size, signal),
    ...QUERY_TIMES.list,
  });
