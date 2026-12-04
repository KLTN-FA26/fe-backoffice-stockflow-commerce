/**
 * Lãi / lỗ vận chuyển — schema tại biên API (`GET /reports/freight-pnl`, quyền `reporting-freight-pnl:READ`; BE
 * `FreightPnlReportResponse`): `{ from, to (YYYY-MM), totals, rows: PageResponse<Row> }`; mỗi dòng là
 * `OrderFreightMarginResponse` cộng khách và `contractSignedOn` (ngày ký hợp đồng đầu — kỳ tính theo ngày này). `totals`
 * của cả bộ lọc: ngân sách / chênh lệch / % chỉ trên đơn đã ra giá, vắng khi không đơn nào ra giá. Đọc lỏng: trạng thái /
 * lý do lạ → "UNKNOWN", số tiền vắng → null (BE bỏ trường null).
 */

import { z } from "zod";

import { FREIGHT_ESTIMATE_STATUSES, FREIGHT_NOT_PRICED_REASONS } from "@/constants/statuses";
import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

const money = omittedOrNull(z.number());

/** Mã BE chưa biết → "UNKNOWN" (vẫn hiện dòng, nhãn chung) thay vì làm hỏng cả trang. */
function lenient<const T extends readonly [string, ...string[]]>(values: T) {
  return omittedOrNull(z.union([z.enum(values), z.string().transform(() => "UNKNOWN" as const)]));
}

const batchSchema = z.object({
  batchNo: z.number().int(),
  charged: money,
  vehicleCost: money,
  vehicleBudget: money,
  distanceFee: money,
  margin: money,
});

export const freightPnlRowSchema = z.object({
  orderId: z.string(),
  orderNumber: omittedOrNull(z.string()),
  customerId: omittedOrNull(z.string()),
  customerCode: omittedOrNull(z.string()),
  customerName: omittedOrNull(z.string()),
  /** The day the order's first contract was signed: the period is read against it. */
  contractSignedOn: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  quoteRevision: omittedOrNull(z.number().int()),
  budgetStatus: lenient(FREIGHT_ESTIMATE_STATUSES),
  notPricedReason: lenient(FREIGHT_NOT_PRICED_REASONS),
  contingencyPercent: money,
  shippingFeeCharged: money,
  vehicleCost: money,
  vehicleBudget: money,
  distanceFee: money,
  margin: money,
  marginPercent: money,
  batches: z
    .array(batchSchema)
    .nullish()
    .transform((value) => value ?? []),
});

export const freightPnlTotalsSchema = z.object({
  shippingFeeCharged: money,
  vehicleCost: money,
  vehicleBudget: money,
  margin: money,
  marginPercent: money,
  orders: z.number().int().min(0).default(0),
});

export const freightPnlResponseSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    /** Absent totals read as none: the summary tiles are left out, the table still shows. */
    totals: freightPnlTotalsSchema.nullish().transform((value) => value ?? null),
    rows: bePageSchema(freightPnlRowSchema),
  })
  .transform(({ from, to, totals, rows }) => ({ ...rows, from, to, totals }));
