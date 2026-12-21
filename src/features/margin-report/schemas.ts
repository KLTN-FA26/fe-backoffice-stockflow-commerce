/**
 * Báo cáo biên — schema tại biên API, đối chiếu `reporting/internal/controller/dto/MarginReportResponses.java` (BE
 * origin/develop). Tiền là số đồng nguyên (BigDecimal → số JSON); `marginOnCostPercent` = (giá − vốn) × 100 / vốn, 2 số lẻ,
 * vắng khi vốn bằng 0. BE `non_null`: trường null bị bỏ khỏi JSON → `.nullish()`; kiểu nguyên thuỷ của record (long, int,
 * boolean) và danh sách luôn có → bắt buộc, thiếu là lỗi hợp đồng (màn báo lỗi tải, không hiện 0 giả).
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import {
  MARGIN_REPORT_BASES,
  MARGIN_REPORT_ROW_KINDS,
  PRICE_ZONES,
} from "@/constants/quote-costing";

const money = z.number();
const percent = z.number().nullish();
const count = z.number().int().min(0);
const zone = z.enum(PRICE_ZONES);
const basis = z.enum(MARGIN_REPORT_BASES);

/** `MarginFigures` — cộng dồn; biên có thể âm (bán dưới giá vốn, dòng thu lại của phiếu bổ sung). */
export const marginFiguresSchema = z.object({
  rows: count,
  lines: count,
  revenue: money,
  cost: money,
  marginAmount: money,
  marginOnCostPercent: percent,
});

const approvalSchema = z.object({
  approvedBy: z.string().nullish(),
  approvedByName: z.string().nullish(),
  approvedAt: z.string().nullish(),
  reason: z.string().nullish(),
});

/**
 * `MarginTier` — một giá như lúc gửi, tính trên một cái. Báo giá theo yêu cầu (18/12/2026) có đúng một giá mỗi dòng
 * (`minCartons` 1); báo giá cũ có thể nhiều mức "từ N thùng" — vẫn đọc được, hiện chỉ đọc.
 */
export const marginTierSchema = z.object({
  minCartons: z.number().int(),
  unitPrice: money,
  unitCost: money,
  floorUnitPrice: money.nullish(),
  suggestedUnitPrice: money.nullish(),
  minMarkupPercent: percent,
  targetMarkupPercent: percent,
  layer: z.string().nullish(),
  zone,
  applied: z.boolean(),
  marginAmount: money,
  marginOnCostPercent: percent,
  approval: approvalSchema.nullish(),
});

/** `MarginLine` — `reversal` = dòng cũ phiếu bổ sung thu lại (tiền âm, thùng / cái vẫn dương). */
export const marginLineSchema = z.object({
  quoteId: z.string().nullish(),
  quoteNumber: z.string().nullish(),
  lineNo: z.number().int(),
  sku: z.string(),
  role: z.string().nullish(),
  printProductTypeId: z.string().nullish(),
  productTypeName: z.string().nullish(),
  cartons: z.number().int(),
  unitsPerCarton: z.number().int(),
  units: z.number().int(),
  unitPrice: money,
  unitCost: money,
  zone,
  reversal: z.boolean(),
  revenue: money,
  cost: money,
  marginAmount: money,
  marginOnCostPercent: percent,
  tiers: z.array(marginTierSchema).default([]),
});

const reviewSchema = z.object({
  reviewId: z.string(),
  outcome: z.string(),
  submittedBy: z.string().nullish(),
  submittedByName: z.string().nullish(),
  submittedAt: z.string().nullish(),
  decidedBy: z.string().nullish(),
  decidedByName: z.string().nullish(),
  decidedAt: z.string().nullish(),
  belowCost: z.boolean(),
  reason: z.string().nullish(),
});

/** `MarginRow` — một sự kiện của kỳ (`rowAt`): báo giá / phiếu bổ sung gửi hoặc chốt, hay bộ khuôn công ty chịu (PLATE). */
export const marginRowSchema = z.object({
  rowId: z.string(),
  kind: z.enum(MARGIN_REPORT_ROW_KINDS),
  rowAt: z.string(),
  quoteId: z.string().nullish(),
  quoteNumber: z.string().nullish(),
  revision: z.number().int().nullish(),
  quoteStatus: z.string().nullish(),
  customerId: z.string().nullish(),
  customerName: z.string().nullish(),
  salesUserId: z.string().nullish(),
  salesName: z.string().nullish(),
  sentAt: z.string().nullish(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  orderStatus: z.string().nullish(),
  convertedAt: z.string().nullish(),
  belowCost: z.boolean(),
  totals: marginFiguresSchema,
  lines: z.array(marginLineSchema),
  reviews: z.array(reviewSchema),
  plateSetId: z.string().nullish(),
  plateCostBorneByCompany: money.nullish(),
});

/** `MarginRowsReport` → trang của bảng (kèm kỳ BE đã dùng: mặc định 30 ngày khi không gửi ngày). */
export const marginRowsReportSchema = z
  .object({ basis, from: z.string(), to: z.string(), rows: bePageSchema(marginRowSchema) })
  .transform(({ basis: b, from, to, rows }) => ({ ...rows, basis: b, from, to }));

/** `MarginSummary` — mọi dòng của bộ lọc (không theo trang); nhóm xếp theo doanh thu giảm dần. */
export const marginSummarySchema = z.object({
  basis,
  from: z.string(),
  to: z.string(),
  total: marginFiguresSchema,
  byZone: z.array(z.object({ zone, figures: marginFiguresSchema })),
  tiersByZone: z.array(z.object({ zone, tiers: count, rows: count })),
  bySales: z.array(
    z.object({
      salesUserId: z.string().nullish(),
      salesName: z.string().nullish(),
      figures: marginFiguresSchema,
    }),
  ),
  byProductType: z.array(
    z.object({
      printProductTypeId: z.string().nullish(),
      productTypeName: z.string().nullish(),
      figures: marginFiguresSchema,
    }),
  ),
  plateCostBorneByCompany: money.nullish(),
});
