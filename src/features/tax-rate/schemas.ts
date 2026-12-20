/**
 * Thuế suất GTGT theo kỳ — DTO BE `TaxRatePeriodController` (`GET /tax-rate-periods`, chủ dự án 21/12/2026).
 * Thuế suất là phần trăm (NUMERIC(5,2)); ngày `YYYY-MM-DD`, cả hai đầu tính.
 */

import { z } from "zod";

export const TAX_RATE_PERIOD_STATES = ["PAST", "CURRENT", "UPCOMING"] as const;

const percent = z.union([z.number(), z.string()]).transform(Number);

export const taxClassRateSchema = z.object({
  taxClass: z.string(),
  rate: percent,
});

export const taxRatePeriodSchema = z.object({
  id: z.string(),
  taxClass: z.string(),
  rate: percent,
  validFrom: z.string(),
  validTo: z.string(),
  note: z.string().nullish(),
  state: z.enum(TAX_RATE_PERIOD_STATES),
});

export const taxRatesViewSchema = z.object({
  classes: z.array(taxClassRateSchema),
  periods: z.array(taxRatePeriodSchema),
});

/**
 * Lệnh thêm / sửa kỳ. Luật (BE `TaxRatePeriod`): 0 ≤ thuế suất < 100, tối đa 2 số lẻ; từ ngày sau hôm nay; đến ngày không
 * trước từ ngày. Kiểm ở đây chỉ để báo sớm — BE kiểm lại.
 */
export const taxRatePeriodInputSchema = z
  .object({
    taxClass: z.string().min(1, "Chọn nhóm thuế"),
    rate: z
      .number({ message: "Nhập thuế suất" })
      .min(0, "0 – dưới 100")
      .lt(100, "0 – dưới 100")
      .refine((v) => Math.round(v * 100) === v * 100, "Tối đa 2 số lẻ"),
    validFrom: z.string().min(1, "Chọn ngày"),
    validTo: z.string().min(1, "Chọn ngày"),
    note: z.string().max(500, "Tối đa 500 ký tự").optional(),
  })
  .refine((v) => !v.validTo || !v.validFrom || v.validTo >= v.validFrom, {
    path: ["validTo"],
    message: "Trước từ ngày",
  });
