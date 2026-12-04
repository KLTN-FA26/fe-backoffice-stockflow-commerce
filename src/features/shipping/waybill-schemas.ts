/**
 * Shipping — zod DTO đặt xe hàng loạt từ file (BE `WaybillImportResponse`, docs 09 §4.4).
 * BE bỏ null khỏi JSON nên trường tuỳ chọn khai `.nullish()`; enum khoan dung như `schemas.ts`.
 */

import { z } from "zod";

import { WAYBILL_IMPORT_OUTCOMES, WAYBILL_IMPORT_PROBLEMS } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

import { count, isoInstant, tolerantEnum } from "./schemas";

/** BE `WaybillImportResponse.Line` — một dòng của file và kết quả của nó. */
export const beWaybillImportLineSchema = z.object({
  /** Số dòng trong file, dòng tiêu đề là dòng 1 (số Excel hiện). */
  line: z.number().int().min(1),
  loadCode: z.string().nullish(),
  /** Mã vận đơn hệ thống đã cấp cho lần đặt xe (kết quả nhập), hoặc mã chuyến đang có; vắng ở dòng xem trước của xe chưa đặt. */
  waybillNo: z.string().nullish(),
  vehiclePlate: z.string().nullish(),
  driverName: z.string().nullish(),
  driverPhone: z.string().nullish(),
  /** Giá đã thoả thuận của dòng, nguyên văn như trong file. */
  agreedPrice: z.string().nullish(),
  loadId: z.string().nullish(),
  outcome: tolerantEnum(WAYBILL_IMPORT_OUTCOMES),
  problem: tolerantEnum(WAYBILL_IMPORT_PROBLEMS).nullish(),
});

/** BE `WaybillImportResponse` — xem trước (không có `importId`, chưa ghi gì) hoặc kết quả đã nhập. */
export const beWaybillImportSchema = z.object({
  importId: z.string().nullish(),
  fileName: z.string().nullish(),
  uploadedBy: z.string().nullish(),
  uploadedByName: z.string().nullish(),
  uploadedAt: isoInstant.nullish(),
  rowsTotal: count,
  rowsApplied: count,
  rowsRejected: count,
  lines: z.array(beWaybillImportLineSchema),
});

/** BE `WaybillImportResponse.Row` — một lần nhập trong danh sách. */
export const beWaybillImportRowSchema = z.object({
  importId: z.string(),
  fileName: z.string().nullish(),
  uploadedBy: z.string().nullish(),
  uploadedByName: z.string().nullish(),
  uploadedAt: isoInstant.nullish(),
  rowsTotal: count,
  rowsApplied: count,
  rowsRejected: count,
});

export const beWaybillImportPageSchema = bePageSchema(beWaybillImportRowSchema);

/** BE `WaybillImports.WarehouseOption` — kho được phép đặt xe hàng loạt (RTM-WBIMPORT-WH). */
export const beImportWarehousesSchema = z.array(
  z.object({ warehouseId: z.string(), code: z.string().nullish(), name: z.string() }),
);
export type ImportWarehouse = z.infer<typeof beImportWarehousesSchema>[number];

/** Đầu vào xem trước file đặt xe của MỘT kho (RTM-WBIMPORT-WH): chỉ nhận chuyến của kho này. */
export const waybillImportPreviewInputSchema = z.object({
  file: z.instanceof(File),
  warehouseId: z.string().min(1),
});

/** Nhập file: thêm số dòng ghi đè người dùng đã xác nhận (BR-25). */
export const waybillImportFileInputSchema = waybillImportPreviewInputSchema.extend({
  overwriteLines: z.array(z.number().int()).readonly(),
});
