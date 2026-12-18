/**
 * Tra quy cách + ngoại lệ theo quy cách — API layer (BE `PrintMethodController.effective`, `PrintVariantRuleController`;
 * FE-02 §B3, §B5). Không có quy cách: 404 `VARIANT_NOT_FOUND`. Ngoại lệ `version` cũ → 409 `OPTIMISTIC_LOCK`.
 */

import { api } from "@/lib/api/client";

import { effectiveRulesSchema, variantRuleListSchema, variantRuleSchema } from "./schemas-rules";

import type { EffectiveRules, VariantRule } from "./types";

const RULES = "/print-variant-rules";

export async function getEffectiveRules(sku: string, signal?: AbortSignal): Promise<EffectiveRules> {
  const { data } = await api.get<unknown>("/print-methods/effective", { params: { sku }, signal });
  return effectiveRulesSchema.parse(data);
}

export async function listVariantRules(variantId: string, signal?: AbortSignal): Promise<VariantRule[]> {
  const { data } = await api.get<unknown>(RULES, { params: { variantId }, signal });
  return variantRuleListSchema.parse(data);
}

/** Ghi một ô (quy cách, cách in, kiểu vùng in): tạo hoặc sửa. */
export async function saveVariantRule(body: Record<string, unknown>): Promise<VariantRule> {
  const { data } = await api.put<unknown>(RULES, body);
  return variantRuleSchema.parse(data);
}

/** Xoá (204) → ô theo lại ma trận. */
export async function deleteVariantRule({ id, version }: { id: string; version: number }): Promise<void> {
  await api.delete(`${RULES}/${encodeURIComponent(id)}`, { params: { version } });
}
