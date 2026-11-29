/**
 * Xuất–nhập–tồn — schema tại biên API (BE `reporting` `StockSummaryReportController`).
 *
 * `GET /reports/stock-summary` trả `StockSummaryResponse(from, to, rows: PageResponse<Row>)` — tên trường đối chiếu
 * với `reporting/internal/controller/dto/StockSummaryResponse.java`: kho id / prefix / tên, SKU, khách sở hữu id / mã /
 * tên, cái mỗi thùng, mười cột `Quantity(long units, Long cartons)` và `cartonNote` (mã `NONE` | `NO_CARTON_UNIT` |
 * `NOT_WHOLE_CARTONS`). BE luôn gửi mười cột, `units` và `cartonNote`: bắt buộc — thiếu thì parse lỗi (màn báo lỗi tải),
 * không lặng lẽ hiện 0. Nhãn (kho, khách) và `cartons` BE có thể bỏ khi null (`non_null`) nên `.nullish()`.
 *
 * `GET /reports/stock-summary/lines` (R-1) theo `reporting/internal/controller/dto/StockSummaryLine.java`.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import { STOCK_SUMMARY_CARTON_NOTES, STOCK_SUMMARY_LINE_COLUMNS } from "./labels";

/** Một cột của báo cáo: số cái và số thùng (BE để trống thùng khi không chia hết, kèm `cartonNote` của dòng). */
export const stockMeasureSchema = z
  .object({
    units: z.number().int(),
    cartons: z.number().int().nullish(),
  })
  .transform((m) => ({ units: m.units, cartons: m.cartons ?? null }));

/** Vì sao số thùng để trống; mã BE mới → `UNKNOWN` (vẫn hiện dòng). */
const cartonNoteSchema = z.union([
  z.enum(STOCK_SUMMARY_CARTON_NOTES),
  z.string().transform(() => "UNKNOWN" as const),
]);

export const stockSummaryRowSchema = z.object({
  warehouseId: z.string().nullish(),
  warehousePrefix: z.string().nullish(),
  warehouseName: z.string().nullish(),
  sku: z.string(),
  ownerId: z.string().nullish(),
  ownerCode: z.string().nullish(),
  ownerName: z.string().nullish(),
  unitsPerCarton: z.number().int().nullish(),
  opening: stockMeasureSchema,
  received: stockMeasureSchema,
  returned: stockMeasureSchema,
  putBack: stockMeasureSchema,
  picked: stockMeasureSchema,
  adjustedIn: stockMeasureSchema,
  adjustedOut: stockMeasureSchema,
  otherIn: stockMeasureSchema,
  otherOut: stockMeasureSchema,
  closing: stockMeasureSchema,
  cartonNote: cartonNoteSchema,
});

export const stockSummaryResponseSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    rows: bePageSchema(stockSummaryRowSchema),
  })
  .transform(({ from, to, rows }) => ({ ...rows, from, to }));

/** Cột lạ (BE thêm về sau) → "UNKNOWN": vẫn hiện dòng, nhãn chung. */
const lineColumnSchema = z.union([
  z.enum(STOCK_SUMMARY_LINE_COLUMNS),
  z.string().transform(() => "UNKNOWN" as const),
]);

/** §C-R R-1 `StockSummaryLine` — chỉ dòng được tính vào một cột (chuyển vị trí trong kho không có), cũ nhất trước. */
export const stockSummaryLineSchema = z.object({
  movementId: z.string(),
  occurredAt: z.string(),
  column: lineColumnSchema,
  movementType: z.string(),
  /** Thùng của dòng sổ; vắng với dòng cũ không gắn thùng. */
  lpn: z.string().nullish(),
  units: z.number().int(),
  fromLocation: z.string().nullish(),
  toLocation: z.string().nullish(),
  referenceType: z.string(),
  referenceId: z.string(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
});

export const stockSummaryLinePageSchema = bePageSchema(stockSummaryLineSchema);
