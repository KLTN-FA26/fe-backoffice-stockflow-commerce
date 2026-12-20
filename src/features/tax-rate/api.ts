/**
 * Thuế suất GTGT theo kỳ — BE `TaxRatePeriodController` (chủ dự án 21/12/2026):
 *
 *   GET    /tax-rate-periods        `sales-tax-rate-periods:READ`   → `{classes, periods}`
 *   POST   /tax-rate-periods        `…:CREATE` → kỳ mới (từ ngày sau hôm nay)
 *   PUT    /tax-rate-periods/{id}   `…:UPDATE` → kỳ chưa bắt đầu
 *   DELETE /tax-rate-periods/{id}   `…:DELETE` → 204, kỳ chưa bắt đầu
 */

import { api } from "@/lib/api/client";

import { taxRatePeriodSchema, taxRatesViewSchema } from "./schemas";

import type { TaxRatePeriod, TaxRatePeriodInput, TaxRatesView } from "./types";

export const TAX_RATE_PERIODS_PATH = "/tax-rate-periods";
const periodPath = (id: string) => `${TAX_RATE_PERIODS_PATH}/${encodeURIComponent(id)}`;

const body = (input: TaxRatePeriodInput) => ({
  taxClass: input.taxClass,
  rate: input.rate,
  validFrom: input.validFrom,
  validTo: input.validTo,
  note: input.note?.trim() ? input.note.trim() : null,
});

export async function listTaxRatePeriods(signal?: AbortSignal): Promise<TaxRatesView> {
  const { data } = await api.get<unknown>(TAX_RATE_PERIODS_PATH, { signal });
  return taxRatesViewSchema.parse(data);
}

export async function createTaxRatePeriod(input: TaxRatePeriodInput): Promise<TaxRatePeriod> {
  const { data } = await api.post<unknown>(TAX_RATE_PERIODS_PATH, body(input));
  return taxRatePeriodSchema.parse(data);
}

export async function updateTaxRatePeriod(
  id: string,
  input: TaxRatePeriodInput,
): Promise<TaxRatePeriod> {
  const { data } = await api.put<unknown>(periodPath(id), body(input));
  return taxRatePeriodSchema.parse(data);
}

export async function deleteTaxRatePeriod(id: string): Promise<void> {
  await api.delete(periodPath(id));
}
