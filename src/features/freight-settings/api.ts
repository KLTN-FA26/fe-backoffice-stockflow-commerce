/**
 * Tham số vận chuyển — API back office (HOP-DONG-API §3.2): công tắc ghép đơn. % dự phòng (S1–S3) đã bỏ cùng ngân sách xe
 * của báo giá (quyết định chủ dự án 05/12). Parse tại biên; thân `PUT` kiểm `.strict()` trước khi gửi.
 *
 *   GET /fulfillment/consolidation-setting                (fulfillment-consolidation-settings:READ)       S4
 *   PUT /fulfillment/consolidation-setting {version, consolidationAllowed, note?}  (…:UPDATE)            S5
 *   GET /fulfillment/consolidation-setting/changes?page&size  (…:READ)                                    S6
 */

import { PAGE_SIZE } from "@/constants";
import { FREIGHT_API } from "@/constants/freight";

import { api } from "@/lib/api/client";

import {
  consolidationSettingChangePageSchema,
  consolidationSettingInputSchema,
  consolidationSettingSchema,
} from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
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
