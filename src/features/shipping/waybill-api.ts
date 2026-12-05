/**
 * Shipping — API đặt xe hàng loạt từ file (BE `WaybillImportController`; docs 09 §4.4). Từ 04/12/2026 một dòng của file là một
 * lần ĐẶT XE (mã chuyến, biển số, tài xế, SĐT, giá chưa VAT — không còn cột mã vận đơn: hệ thống tự cấp). Mã vận đơn chỉ đọc;
 * không còn `PUT /loads/{id}/waybill` và `GET /loads/{id}/waybill-history`.
 *
 *   GET  /fulfillment/waybill-imports/template          → file CSV mẫu (UTF-8 có BOM) — `fulfillment-waybill-imports:READ`
 *   GET  /fulfillment/waybill-imports/warehouses        → kho được chọn khi nhập (theo kho được gán) — `…:CREATE`
 *   POST /fulfillment/waybill-imports/preview           multipart `file` + `warehouseId` (bắt buộc, chỉ nhận chuyến của kho đó) → kiểm từng dòng, chưa ghi gì — `…:CREATE`
 *   POST /fulfillment/waybill-imports?overwriteLines=…  multipart `file` → đặt xe các dòng hợp lệ; dòng GHI ĐÈ thông tin của xe đã
 *        đặt chỉ áp khi số dòng nằm trong `overwriteLines` (BR-25) — `…:CREATE`. 400 WAYBILL_IMPORT_INVALID_FILE.
 * File vận đơn đính kèm chuyến (BR-28, tuỳ chọn) ở `attached-files-api.ts`.
 */

import { api } from "@/lib/api/client";

import { beImportWarehousesSchema, beWaybillImportSchema } from "./waybill-schemas";

import type { WaybillImport, WaybillImportFileInput, WaybillImportPreviewInput } from "./types";

export const WAYBILL_IMPORTS_PATH = "/fulfillment/waybill-imports";

/** File mẫu đặt xe hàng loạt (CSV UTF-8 có BOM — Excel đọc đúng tiêu đề tiếng Việt). */
export async function downloadWaybillTemplate(): Promise<Blob> {
  const { data } = await api.get<Blob>(`${WAYBILL_IMPORTS_PATH}/template`, {
    responseType: "blob",
  });
  return data;
}

/** Kho người dùng được đặt xe hàng loạt: kho đang hoạt động, giới hạn theo kho được gán (`…:CREATE`). */
export async function listImportWarehouses(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(`${WAYBILL_IMPORTS_PATH}/warehouses`, { signal });
  return beImportWarehousesSchema.parse(data);
}

/** Như `uploadVariantMedia`: ghi đè `application/json` mặc định của axios client để trình duyệt đặt boundary. */
const MULTIPART = { "Content-Type": "multipart/form-data" } as const;

function formOf(file: File): FormData {
  const form = new FormData();
  form.append("file", file);
  return form;
}

/** Xem trước: kiểm từng dòng của file với các chuyến nó nêu, KHÔNG ghi gì. */
export async function previewWaybillImport({
  file,
  warehouseId,
}: WaybillImportPreviewInput): Promise<WaybillImport> {
  const { data } = await api.post<unknown>(`${WAYBILL_IMPORTS_PATH}/preview`, formOf(file), {
    headers: MULTIPART,
    params: { warehouseId },
  });
  return beWaybillImportSchema.parse(data);
}

/**
 * Nhập file: các dòng hợp lệ được áp dụng (đặt xe), dòng lỗi giữ lại kèm lý do, file được lưu làm file vận đơn của các chuyến
 * đã đặt xe. `overwriteLines` = số dòng người dùng đã xác nhận ghi đè (BR-25).
 */
export async function importWaybillFile({
  file,
  warehouseId,
  overwriteLines,
}: WaybillImportFileInput): Promise<WaybillImport> {
  const { data } = await api.post<unknown>(WAYBILL_IMPORTS_PATH, formOf(file), {
    headers: MULTIPART,
    params: {
      warehouseId,
      ...(overwriteLines.length > 0 ? { overwriteLines: overwriteLines.join(",") } : {}),
    },
  });
  return beWaybillImportSchema.parse(data);
}
