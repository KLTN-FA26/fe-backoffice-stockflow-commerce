/**
 * Lãi lỗ vận chuyển (QUYET-DINH VC-15; HOP-DONG-API §1.12, §3.5 R1). `GET /reports/freight-pnl` trả
 * `FreightPnlResponse(from, to, totals, rows: PageResponse<Row>)`. Phản hồi không `.strict()`, trường null BE bỏ khỏi JSON →
 * `omittedOrNull`; mã cách chia lạ → `UNKNOWN` (vẫn hiện dòng). Input (bộ lọc gửi đi) `.strict()`.
 */

import { z } from "zod";

import { FREIGHT_PNL_SHARE_BASES, FREIGHT_PNL_WEIGHT_BASES } from "@/constants/freight";
import { FREIGHT_FIELD_MESSAGES as MSG } from "@/constants/labels-freight";
import { FREIGHT_PNL_MAX_DAYS } from "@/constants/numbers";

import { bePageSchema } from "@/lib/api/page-schema";
import { inclusiveDays, isValidIsoDay } from "@/lib/date-range";
import { isoDate, omittedOrNull } from "@/lib/validation/primitives";

function tolerant<const T extends readonly [string, ...string[]]>(values: T) {
  return z.enum([...values, "UNKNOWN"]).catch("UNKNOWN");
}

export const freightPnlTotalsSchema = z.object({
  orders: z.number().int(),
  loads: z.number().int(),
  unpricedLoads: z.number().int(),
  /** Review fix 2026-12-01 (§1.12): của `unpricedLoads`, những chuyến đặt sau khi áp dụng mà hãng không báo giá. */
  priceUnavailableLoads: z.number().int(),
  feeAllocated: z.number(),
  cost: z.number(),
  margin: z.number(),
  marginPercent: omittedOrNull(z.number()),
});

export const freightPnlRowSchema = z.object({
  orderId: z.string(),
  orderNumber: omittedOrNull(z.string()),
  customerId: omittedOrNull(z.string()),
  customerName: omittedOrNull(z.string()),
  /** Phí vận chuyển của đơn chưa VAT, trừ phần miễn (§8 O-16). */
  fee: z.number(),
  /** Phần phí của các thùng đi trong kỳ (§1.12). */
  feeAllocated: z.number(),
  cost: z.number(),
  margin: z.number(),
  marginPercent: omittedOrNull(z.number()),
  loads: z.number().int(),
  cartons: z.number().int(),
  unpricedLoads: z.number().int(),
  priceUnavailableLoads: z.number().int(),
  weightBasis: tolerant(FREIGHT_PNL_WEIGHT_BASES),
  shareBasis: tolerant(FREIGHT_PNL_SHARE_BASES),
});

export const freightPnlResponseSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    totals: freightPnlTotalsSchema,
    rows: bePageSchema(freightPnlRowSchema),
  })
  .transform(({ rows, ...rest }) => ({ ...rows, ...rest }));

/**
 * Bộ lọc gửi BE (R1): kỳ `from`..`to` theo ngày Việt Nam, khách tuỳ chọn. VC-15 / §3.5: `from ≤ to` và kỳ tối đa
 * `FREIGHT_PNL_MAX_DAYS` ngày (BE 400 nếu sai) — chặn trước khi gửi.
 */
export const freightPnlFilterInputSchema = z
  .object({
    from: isoDate,
    to: isoDate,
    customerId: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    // Ngày lịch có thật (31/02 qua được regex của `isoDate` nhưng BE trả 400)
    if (!isValidIsoDay(value.from) || !isValidIsoDay(value.to)) {
      ctx.addIssue({ code: "custom", path: ["from"], message: MSG.rangeInvalid });
      return;
    }
    if (value.from > value.to) {
      ctx.addIssue({ code: "custom", path: ["to"], message: MSG.rangeReversed });
      return;
    }
    if (inclusiveDays(value) > FREIGHT_PNL_MAX_DAYS)
      ctx.addIssue({ code: "custom", path: ["to"], message: MSG.rangeTooLong });
  });
