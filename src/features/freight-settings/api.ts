/**
 * Tham số vận chuyển — API back office (HOP-DONG-API §3.2). Parse tại biên; thân `PUT` kiểm `.strict()` trước khi gửi.
 *
 *   GET /freight-settings/budget                         (sales-freight-budget-settings:READ)           S1
 *   PUT /freight-settings/budget  {version, contingencyPercent, overrunThresholdPercent, note?}  (…:UPDATE)  S2
 *       400 VALIDATION_FAILED, 409 OPTIMISTIC_LOCK; không đổi gì → 200, không ghi nhật ký
 *   GET /freight-settings/budget/changes?page&size        (…:READ)                                       S3
 *   GET /fulfillment/consolidation-setting                (fulfillment-consolidation-settings:READ)       S4
 *   PUT /fulfillment/consolidation-setting {version, consolidationAllowed, note?}  (…:UPDATE)            S5
 *   GET /fulfillment/consolidation-setting/changes?page&size  (…:READ)                                    S6
 */

import { PAGE_SIZE } from "@/constants";
import { FREIGHT_API } from "@/constants/freight";

import { api } from "@/lib/api/client";

import {
  budgetSettingChangePageSchema,
  budgetSettingInputSchema,
  budgetSettingSchema,
  consolidationSettingChangePageSchema,
  consolidationSettingInputSchema,
  consolidationSettingSchema,
} from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  BudgetSetting,
  BudgetSettingBody,
  BudgetSettingChange,
  ConsolidationSetting,
  ConsolidationSettingBody,
  ConsolidationSettingChange,
} from "./types";

export interface SettingChangeParams extends ListQueryParams {
  page?: number;
  size?: number;
}

const pageQuery = ({ page = 0, size = PAGE_SIZE.sm }: SettingChangeParams) => ({
  page: Math.max(0, page),
  size,
});

export async function getBudgetSetting(signal?: AbortSignal): Promise<BudgetSetting> {
  const { data } = await api.get<unknown>(FREIGHT_API.budgetSetting, { signal });
  return budgetSettingSchema.parse(data);
}

export async function updateBudgetSetting(body: BudgetSettingBody): Promise<BudgetSetting> {
  const { data } = await api.put<unknown>(
    FREIGHT_API.budgetSetting,
    budgetSettingInputSchema.parse(body),
  );
  return budgetSettingSchema.parse(data);
}

export async function listBudgetSettingChanges(
  params: SettingChangeParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<BudgetSettingChange>> {
  const { data } = await api.get<unknown>(FREIGHT_API.budgetSettingChanges, {
    params: pageQuery(params),
    signal,
  });
  return budgetSettingChangePageSchema.parse(data);
}

export async function getConsolidationSetting(signal?: AbortSignal): Promise<ConsolidationSetting> {
  const { data } = await api.get<unknown>(FREIGHT_API.consolidationSetting, { signal });
  return consolidationSettingSchema.parse(data);
}

export async function updateConsolidationSetting(
  body: ConsolidationSettingBody,
): Promise<ConsolidationSetting> {
  const { data } = await api.put<unknown>(
    FREIGHT_API.consolidationSetting,
    consolidationSettingInputSchema.parse(body),
  );
  return consolidationSettingSchema.parse(data);
}

export async function listConsolidationSettingChanges(
  params: SettingChangeParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ConsolidationSettingChange>> {
  const { data } = await api.get<unknown>(FREIGHT_API.consolidationSettingChanges, {
    params: pageQuery(params),
    signal,
  });
  return consolidationSettingChangePageSchema.parse(data);
}
