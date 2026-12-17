import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { MARGIN_POLICY_KEYS as K } from "@/constants/margin-policy";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getMarginChanges, getMarginPolicy } from "./api";
import { changeFilterParams } from "./selectors";

import type { ChangeFilter } from "./types";

export const marginPolicyKeys = {
  all: [K.root] as const,
  policy: () => [K.root, K.policy] as const,
  changes: (page: number, size: number, filter: ChangeFilter) =>
    [K.root, K.changes, page, size, filter] as const,
};

export const useMarginPolicy = () =>
  useQuery({
    queryKey: marginPolicyKeys.policy(),
    queryFn: ({ signal }) => getMarginPolicy(signal),
    ...QUERY_TIMES.detail,
  });

export const useMarginChanges = (page: number, size: number, filter: ChangeFilter) =>
  useQuery({
    queryKey: marginPolicyKeys.changes(page, size, filter),
    queryFn: ({ signal }) => getMarginChanges(page, size, changeFilterParams(filter), signal),
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
