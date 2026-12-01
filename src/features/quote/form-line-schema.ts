/**
 * Báo giá — schema của một dòng trên form lập / sửa (BE `QuoteRequests.Line`, + số thùng từng đợt và phụ phí vận chuyển
 * / thùng — HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q1). Strict: khoá lạ là lỗi.
 */

import { z } from "zod";

import {
  QUOTE_SHIPPING_BUDGET_LABELS,
  QUOTE_SHIPPING_SURCHARGE_MAX,
} from "@/constants/labels-quote-shipping";
import { formatNumber } from "@/lib/format/number";

const INT = /^\d+$/;

/** Hôm nay theo giờ Việt Nam, `YYYY-MM-DD` (BE `BusinessCalendar`). */
export function todayVn(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

const positiveInt = (message: string) =>
  z
    .string()
    .trim()
    .regex(INT, message)
    .refine((v) => Number(v) >= 1, message);

export const tierInputSchema = z.object({
  // BE `QuoteRequests.Tier`: minQuantity ≥ 1 (thùng), unitPrice nguyên VND ≥ 1 (`@Digits(15,0)`).
  minQuantity: positiveInt("Số thùng tối thiểu là số nguyên ≥ 1"),
  unitPrice: positiveInt("Đơn giá là số nguyên VND ≥ 1").refine((v) => v.length <= 15, {
    message: "Đơn giá quá lớn",
  }),
});

export const quoteLineInputSchema = z
  .object({
    /** SKU riêng của khách (14 BR-04): chỉ chọn từ danh sách, không gõ tự do. */
    sku: z.string().trim().min(1, "Chọn SKU riêng của khách"),
    cartons: positiveInt("Số thùng là số nguyên ≥ 1").refine(
      (v) => Number(v) <= 1_000_000,
      "Tối đa 1.000.000 thùng",
    ),
    /**
     * Dòng có giá tham chiếu để BE tự lấy khi bỏ trống bậc giá: giá riêng của khách (`GET /catalog/customer-prices/…`),
     * không có thì giá chuẩn của quy cách (`GET /catalog/standard-prices/…`, 13 BR-04 sửa ngày 2026-11-26). Tên giữ từ
     * trước khi có giá chuẩn; form điền theo `useLinePriceSuggestion`.
     */
    hasCustomerPrice: z.boolean(),
    /** MOQ (thùng) của giá tham chiếu đó, do form điền cùng `hasCustomerPrice`; vắng = chưa biết. */
    customerPriceMoq: z.number().nullish(),
    tiers: z.array(z.object({ minQuantity: z.string().trim(), unitPrice: z.string().trim() })),
    /**
     * VC-10 (14 BR-33 sửa 2026-12-01, HOP-DONG-API §1.2): số thùng từng đợt; `[]` = chia đều theo số thùng và số đợt
     * (BE chia đều khi vắng). Ô do Sale sửa thì giữ đúng số đã gõ.
     */
    batchCartons: z.array(z.string().trim()).default([]),
    /** VC-2 (14 BR-20 sửa 2026-12-01, §1.6): phụ phí vận chuyển / thùng, VND nguyên; "" = chưa nhập (nháp vẫn lưu được). */
    shippingSurchargePerCarton: z.string().trim().default(""),
  })
  .strict()
  .superRefine((line, ctx) => {
    // VC-2 / O-21 (HOP-DONG-API §1.6): phụ phí nguyên 0..10.000.000 đ / thùng (BE `@DecimalMax`, `@Digits(8, 0)`).
    const surcharge = line.shippingSurchargePerCarton;
    if (surcharge && (!INT.test(surcharge) || Number(surcharge) > QUOTE_SHIPPING_SURCHARGE_MAX))
      ctx.addIssue({
        code: "custom",
        path: ["shippingSurchargePerCarton"],
        message: QUOTE_SHIPPING_BUDGET_LABELS.surcharge.invalid(
          formatNumber(QUOTE_SHIPPING_SURCHARGE_MAX),
        ),
      });
    // 13 BR-05 / BR-04: bỏ trống bậc giá = BE lấy giá riêng của khách, không có thì giá chuẩn; không có cả hai thì nhập.
    const cartons = INT.test(line.cartons) ? Number(line.cartons) : null;
    if (line.tiers.length === 0) {
      // BE `defaultTiers`: dưới MOQ của giá riêng thì 400 `refusal.quote.belowOwnPriceMinimum`.
      if (
        line.hasCustomerPrice &&
        cartons !== null &&
        line.customerPriceMoq != null &&
        cartons < line.customerPriceMoq
      )
        ctx.addIssue({
          code: "custom",
          path: ["tiers"],
          message: `Dưới mức tối thiểu ${line.customerPriceMoq} thùng của bảng giá — nhập bậc giá đã thoả thuận`,
        });
      if (!line.hasCustomerPrice)
        ctx.addIssue({
          code: "custom",
          path: ["tiers"],
          message:
            "Chưa có giá riêng của khách lẫn giá chuẩn cho SKU này — nhập ít nhất một bậc giá",
        });
      return;
    }
    if (line.tiers.length > 20)
      ctx.addIssue({ code: "custom", path: ["tiers"], message: "Tối đa 20 bậc giá" });
    line.tiers.forEach((tier, index) => {
      for (const issue of tierInputSchema.safeParse(tier).error?.issues ?? [])
        ctx.addIssue({
          code: "custom",
          path: ["tiers", index, ...issue.path],
          message: issue.message,
        });
    });
    // BE `Quote.java` (QUOTE_BELOW_MOQ, 409): số thùng của SKU phải đạt bậc thấp nhất (= MOQ) của bậc giá nhập tay.
    const minTier = Math.min(
      ...line.tiers
        .filter((tier) => INT.test(tier.minQuantity))
        .map((tier) => Number(tier.minQuantity)),
    );
    if (cartons !== null && Number.isFinite(minTier) && cartons < minTier)
      ctx.addIssue({
        code: "custom",
        path: ["cartons"],
        message: `Thấp hơn MOQ ${minTier} thùng của bậc giá đã nhập`,
      });
    const mins = line.tiers.map((tier) => tier.minQuantity);
    if (new Set(mins).size !== mins.length)
      ctx.addIssue({
        code: "custom",
        path: ["tiers"],
        message: "Hai bậc giá trùng số thùng tối thiểu",
      });
  });
