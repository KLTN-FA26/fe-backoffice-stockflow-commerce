/**
 * Tham số vận chuyển — query hooks. Công tắc ghép đơn build key dưới `SHARED_QUERY_ROOTS.consolidationSetting` (màn lập kế
 * hoạch xếp xe đọc cùng root) nên đổi công tắc làm mới cả hai màn.
 */

import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";

import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  getBudgetSetting,
  getConsolidationSetting,
  listBudgetSettingChanges,
  listConsolidationSettingChanges,
} from "./api";

import type { SettingChangeParams } from "./api";

export const freightSettingKeys = {
  all: ["freight-settings"] as const,
  budget: () => [...freightSettingKeys.all, "budget"] as const,
  budgetChanges: (params: SettingChangeParams) =>
    [...freightSettingKeys.all, "budget-changes", params] as const,
};

export const consolidationSettingKeys = {
  all: [SHARED_QUERY_ROOTS.consolidationSetting] as const,
  setting: () => [...consolidationSettingKeys.all, "setting"] as const,
  changes: (params: SettingChangeParams) =>
    [...consolidationSettingKeys.all, "changes", params] as const,
};

export function useBudgetSetting(enabled: boolean) {
  return useQuery({
    queryKey: freightSettingKeys.budget(),
    queryFn: ({ signal }) => getBudgetSetting(signal),
    enabled,
    staleTime: QUERY_TIMES.detail.staleTime,
  });
}

export function useBudgetSettingChanges(params: SettingChangeParams, enabled: boolean) {
  return useQuery({
    queryKey: freightSettingKeys.budgetChanges(params),
    queryFn: ({ signal }) => listBudgetSettingChanges(params, signal),
    enabled,
    staleTime: QUERY_TIMES.list.staleTime,
  });
}

export function useConsolidationSetting(enabled: boolean) {
  return useQuery({
    queryKey: consolidationSettingKeys.setting(),
    queryFn: ({ signal }) => getConsolidationSetting(signal),
    enabled,
    staleTime: QUERY_TIMES.detail.staleTime,
  });
}

export function useConsolidationSettingChanges(params: SettingChangeParams, enabled: boolean) {
  return useQuery({
    queryKey: consolidationSettingKeys.changes(params),
    queryFn: ({ signal }) => listConsolidationSettingChanges(params, signal),
    enabled,
    staleTime: QUERY_TIMES.list.staleTime,
  });
}
