/**
 * Xuất–nhập–tồn — schema tại biên API (BE `reporting` `StockSummaryReportController`).
 *
 * `GET /reports/stock-summary` trả `StockSummaryResponse(from, to, rows: PageResponse<Row>)`. HOP-DONG-API-1 không
 * ghi tên trường của `Row`: các tên dưới đây lấy theo khảo sát R3 §6 (đọc code BE) — kho id / prefix / tên, SKU, khách
 * sở hữu id / mã / tên, cái mỗi thùng, mười cột `{units, cartons}` và `cartonNote`. **Cần đối chiếu với
 * `StockSummaryReportController` trước khi gộp** (xem báo cáo A9). Mọi trường ngoài số liệu là `.nullish()` để một tên
 * lệch chỉ làm trống ô, không làm hỏng cả trang.
 *
 * `GET /reports/stock-summary/lines` (R-1) đúng theo §C-R (đã chốt).
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import { STOCK_SUMMARY_LINE_COLUMNS } from "./labels";

/** Một cột của báo cáo: số cái và số thùng (BE để trống thùng khi không chia hết, kèm `cartonNote` của dòng). */
export const stockMeasureSchema = z
  .object({
    units: z.number().catch(0),
    cartons: z.number().nullish(),
  })
  .nullish()
  .transform((m) => ({ units: m?.units ?? 0, cartons: m?.cartons ?? null }));

export const stockSummaryRowSchema = z.object({
  warehouseId: z.string().nullish(),
  warehousePrefix: z.string().nullish(),
  warehouseName: z.string().nullish(),
  sku: z.string(),
  ownerId: z.string().nullish(),
  ownerCode: z.string().nullish(),
  ownerName: z.string().nullish(),
  unitsPerCarton: z.number().nullish(),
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
  cartonNote: z.string().nullish(),
});

export const stockSummaryResponseSchema = z
  .object({
    from: z.string().nullish(),
    to: z.string().nullish(),
    rows: bePageSchema(stockSummaryRowSchema),
  })
  .transform(({ from, to, rows }) => ({ ...rows, from: from ?? null, to: to ?? null }));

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
  movementType: z.string().nullish(),
  lpn: z.string().nullish(),
  units: z.number(),
  fromLocation: z.string().nullish(),
  toLocation: z.string().nullish(),
  referenceType: z.string().nullish(),
  referenceId: z.string().nullish(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
});

export const stockSummaryLinePageSchema = bePageSchema(stockSummaryLineSchema);
