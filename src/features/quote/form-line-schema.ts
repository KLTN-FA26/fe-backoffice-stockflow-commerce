/**
 * Báo giá — schema của một dòng trên form lập / sửa (BE `QuoteRequests.Line`, + số thùng từng đợt và phụ phí vận chuyển
 * / thùng — HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q1). Strict: khoá lạ là lỗi.
 */

import { z } from "zod";

import {
  QUOTE_SHIPPING_BUDGET_LABELS,
  QUOTE_SHIPPING_SURCHARGE_MAX,
} from "@/constants/labels-quote-shipping";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import {
  CARTON_SURCHARGE_LABELS,
  CARTON_SURCHARGE_MAX,
  CARTON_SURCHARGE_REASON_MAX,
} from "@/constants/labels-quote-pricing";
import { formatNumber } from "@/lib/format/number";

import { divisibleCartonPrices } from "./carton-price";

const PRICE = QUOTE_FORM_LABELS.cartonPrice;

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
    cartons: positiveInt(QUOTE_FORM_LABELS.missing.cartonsMin).refine(
      (v) => Number(v) <= 1_000_000,
      "Tối đa 1.000.000 thùng",
    ),
    /** F3 (chủ dự án 03/12/2026): giá một thùng, VND nguyên; "" = chưa nhập. */
    cartonPrice: z.string().trim().default(""),
    /**
     * Số cái / thùng của SKU khi form biết (dòng đã lưu, hoặc SKU riêng BE trả kèm) — để báo ngay giá thùng không chia hết
     * (F3). Form điền, không gửi BE; vắng = chưa biết, BE kiểm khi lưu (400 kèm hai giá gợi ý).
     */
    unitsPerCarton: z.number().int().nullish(),
    /**
     * Bậc giá của dòng lập trước F3 (chỉ xem): giữ nguyên khi lưu nếu Sale không nhập giá một thùng; nhập giá một thùng
     * thì thay hết bằng một giá.
     */
    tiers: z.array(z.object({ minQuantity: z.string().trim(), unitPrice: z.string().trim() })),
    /**
     * VC-10 (14 BR-33 sửa 2026-12-01, HOP-DONG-API §1.2): số thùng từng đợt; `[]` = chia đều theo số thùng và số đợt
     * (BE chia đều khi vắng). Ô do Sale sửa thì giữ đúng số đã gõ.
     */
    batchCartons: z.array(z.string().trim()).default([]),
    /** VC-2 (14 BR-20 sửa 2026-12-01, §1.6): phụ phí vận chuyển / thùng, VND nguyên; "" = chưa nhập (nháp vẫn lưu được). */
    shippingSurchargePerCarton: z.string().trim().default(""),
    /**
     * Báo giá bổ sung (flow audit 2026-12-03 §6, BE `Line.amendsOrderLineId`): dòng đơn mà dòng này giữ / đổi; "" = dòng
     * thêm (SKU mới của dự án) hoặc báo giá thường.
     */
    amendsOrderLineId: z.string().trim().optional(),
    /**
     * Pricing plan 2026-12-03 §4: phụ phí / thùng khách trả trên dòng (VND nguyên 1..10.000.000) và lý do khách đọc —
     * có cái này thì phải có cái kia; "" cả hai = không có. BE tự lập dòng phí CARTON_SURCHARGE.
     */
    cartonSurchargePerCarton: z.string().trim().optional(),
    cartonSurchargeReason: z.string().trim().optional(),
    /**
     * Pricing round 2 (supplement): the surcharge the saved line carried when the form opened — form-only, never sent. A
     * line amending an order line whose surcharge Sales cleared sends `cartonSurchargePerCarton: 0` (BE: 0 removes it,
     * omitted keeps the one agreed), so clearing the box is not silently undone.
     */
    cartonSurchargeSaved: z.string().trim().optional(),
  })
  .strict()
  .superRefine((line, ctx) => {
    refineCartonSurcharge(line, ctx);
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
    const price = line.cartonPrice;
    if (price) {
      const message = cartonPriceIssue(price, line.unitsPerCarton);
      if (message) ctx.addIssue({ code: "custom", path: ["cartonPrice"], message });
      return;
    }
    // Dòng lập trước F3 còn bậc giá: giữ nguyên, BE kiểm như cũ.
    if (line.tiers.length > 0) refineLegacyTiers(line, ctx);
    // Ô giá trống được (ADR-0021, `QuoteService.suggestedTiers`): BE lưu giá đề xuất của khung giá, hoặc để dòng chưa có
    // giá khi chưa có giá vốn (nháp lưu được, gửi bị từ chối).
  });

/** Lỗi của ô giá một thùng: số nguyên VND ≥ 1, ≤ 15 chữ số, chia hết cho số cái / thùng khi biết (F3). */
function cartonPriceIssue(price: string, unitsPerCarton: number | null | undefined): string | null {
  if (!INT.test(price) || Number(price) < 1) return PRICE.invalid;
  if (price.length > 15) return PRICE.tooLarge;
  const near = divisibleCartonPrices(Number(price), unitsPerCarton);
  return near && unitsPerCarton ? PRICE.notDivisible(formatNumber(unitsPerCarton)) : null;
}

/** Bậc giá của dòng cũ (BE `QuoteRequests.Tier`, `Quote.requireMoq`) — chỉ còn cho dòng chưa đổi sang giá một thùng. */
function refineLegacyTiers(
  line: { cartons: string; tiers: { minQuantity: string; unitPrice: string }[] },
  ctx: z.RefinementCtx,
) {
  line.tiers.forEach((tier, index) => {
    for (const issue of tierInputSchema.safeParse(tier).error?.issues ?? [])
      ctx.addIssue({
        code: "custom",
        path: ["tiers", index, ...issue.path],
        message: issue.message,
      });
  });
  const cartons = INT.test(line.cartons) ? Number(line.cartons) : null;
  const minTier = Math.min(
    ...line.tiers
      .filter((tier) => INT.test(tier.minQuantity))
      .map((tier) => Number(tier.minQuantity)),
  );
  if (cartons !== null && Number.isFinite(minTier) && cartons < minTier)
    ctx.addIssue({
      code: "custom",
      path: ["cartonPrice"],
      message: PRICE.belowLegacyTier(minTier),
    });
}

/** Pricing plan §4 (BE `QuoteRequests.Line`): surcharge whole 1..10 000 000 with a reason ≤ 200, or neither. */
function refineCartonSurcharge(
  line: { cartonSurchargePerCarton?: string; cartonSurchargeReason?: string },
  ctx: z.RefinementCtx,
) {
  const C = CARTON_SURCHARGE_LABELS;
  const value = line.cartonSurchargePerCarton ?? "";
  const reason = line.cartonSurchargeReason ?? "";
  if (value && (!INT.test(value) || Number(value) < 1 || Number(value) > CARTON_SURCHARGE_MAX))
    ctx.addIssue({
      code: "custom",
      path: ["cartonSurchargePerCarton"],
      message: C.invalid(formatNumber(CARTON_SURCHARGE_MAX)),
    });
  if (value && !reason)
    ctx.addIssue({ code: "custom", path: ["cartonSurchargeReason"], message: C.reasonRequired });
  if (!value && reason)
    ctx.addIssue({ code: "custom", path: ["cartonSurchargeReason"], message: C.reasonWithout });
  if (reason.length > CARTON_SURCHARGE_REASON_MAX)
    ctx.addIssue({
      code: "custom",
      path: ["cartonSurchargeReason"],
      message: C.reasonMax(CARTON_SURCHARGE_REASON_MAX),
    });
}
