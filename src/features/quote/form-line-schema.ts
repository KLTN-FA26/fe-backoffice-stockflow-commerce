/**
 * Báo giá — schema của một dòng trên form sửa (EditQuote `lines[]`, HOP-DONG-API 2026-12-18 §6.2). SKU, số thùng và số
 * thùng từng đợt là của yêu cầu giá (chỉ đọc); Sale nhập đúng một giá một thùng và phụ phí. Strict: khoá lạ là lỗi.
 */

import { z } from "zod";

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

export const quoteLineInputSchema = z
  .object({
    /** The quote line edited (EditQuote `lines[].lineId`, HOP-DONG-API 2026-12-18 §6.2). Form-held, sent as is. */
    lineId: z.string(),
    /** SKU of the line, from the pricing request: shown, never edited. */
    sku: z.string(),
    /** Cartons of the line, from the pricing request: shown and used for the preview amounts, never sent. */
    cartons: z.string(),
    /** F3 (chủ dự án 03/12/2026): giá một thùng, VND nguyên; bắt buộc (EditQuote: mỗi dòng đúng một giá). */
    cartonPrice: z.string().trim().default(""),
    /**
     * Số cái / thùng của dòng — để báo ngay giá thùng không chia hết (F3). Form điền, không gửi BE; vắng = chưa biết, BE
     * kiểm khi lưu (400 kèm hai giá gợi ý).
     */
    unitsPerCarton: z.number().int().nullish(),
    /** Báo giá bổ sung (flow audit 2026-12-03 §6): dòng đơn mà dòng này giữ / đổi; "" = dòng thêm hoặc báo giá thường. */
    amendsOrderLineId: z.string().trim().optional(),
    /**
     * Pricing plan 2026-12-03 §4: "Phụ phí" / thùng khách trả trên dòng (VND nguyên 1..10.000.000) và lý do khách đọc — có
     * cái này thì phải có cái kia; "" cả hai = không có. BE tự lập dòng phí CARTON_SURCHARGE.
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
    const price = line.cartonPrice;
    const message = price
      ? cartonPriceIssue(price, line.unitsPerCarton)
      : QUOTE_FORM_LABELS.missing.priceRequired;
    if (message) ctx.addIssue({ code: "custom", path: ["cartonPrice"], message });
  });

/** Lỗi của ô giá một thùng: số nguyên VND ≥ 1, ≤ 15 chữ số, chia hết cho số cái / thùng khi biết (F3). */
function cartonPriceIssue(price: string, unitsPerCarton: number | null | undefined): string | null {
  if (!INT.test(price) || Number(price) < 1) return PRICE.invalid;
  if (price.length > 15) return PRICE.tooLarge;
  const near = divisibleCartonPrices(Number(price), unitsPerCarton);
  return near && unitsPerCarton ? PRICE.notDivisible(formatNumber(unitsPerCarton)) : null;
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
