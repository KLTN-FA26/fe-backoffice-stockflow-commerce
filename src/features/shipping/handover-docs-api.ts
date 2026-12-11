/**
 * Shipping — bộ chứng từ bàn giao, biên bản PDF / Excel, Thử quét và "Gỡ lô khỏi xe" (BE `DispatchController`, SPEC
 * 04/12/2026 §4.3, §4.3a). Base `/api/v1` đã nằm trong axios client.
 *
 *   GET  /fulfillment/loads/{id}/manifest.pdf | manifest.xlsx           `fulfillment-shipments:READ`
 *   GET  /fulfillment/loads/{id}/orders/{orderId}/issue-voucher         `fulfillment-shipments:READ` (một phiếu xuất kho 02-VT)
 *   POST /fulfillment/loads/{id}/document-pack                          `fulfillment-dispatch:UPDATE` → PDF, BE ghi một lần in
 *        404 LOAD_NOT_FOUND; 409 INVALID_LOAD_TRANSITION, LOAD_EMPTY, LOAD_WAYBILL_MISSING, LOAD_DRIVER_MISSING,
 *        LOAD_PLATE_MISSING, LABEL_REPRINT_NEEDED (`details.labelCodes`), LOAD_DOCUMENTS_OUTDATED
 *   GET  /fulfillment/loads/{id}/scan-preview?code=                      `fulfillment-shipments:READ`, không ghi gì
 *   POST /fulfillment/loads/{id}/shipment-removals {expectedVersion, shipmentIds, note?}   `fulfillment-dispatch:UPDATE` → Load
 *        400 VALIDATION_FAILED (lô không có trên biên bản / gỡ hết lô); 409 INVALID_LOAD_TRANSITION,
 *        INVALID_LOAD_PLAN_TRANSITION, LOAD_REMOVAL_SPLITS_SHIPMENT, OPTIMISTIC_LOCK, LOAD_PLAN_RELAYOUT_INCOMPLETE,
 *        ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED
 * PDF / XLSX: thành công BE trả file, lỗi vẫn là JSON envelope (`lib/api/client` đọc body Blob ra trước khi map `ApiError`).
 */

import { api } from "@/lib/api/client";
import { fileNameFromDisposition, getFile } from "@/lib/api/file-download";

import { loadPath } from "./api";
import { beLoadSchema } from "./load-schemas";
import { scanPreviewSchema } from "./scan-preview-schemas";

import type { DownloadedFile } from "@/lib/api/file-download";
import type {
  Load,
  PrintDocumentPackInput,
  RemoveShipmentsInput,
  ScanPreview,
  ScanPreviewInput,
} from "./types";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** In bộ chứng từ bàn giao của xe: PDF một file (02-VT từng đơn → biên bản → biên bản giao nhận từng lô → sơ đồ xếp). */
export async function printDocumentPack(
  { loadId }: PrintDocumentPackInput,
  fallbackName: string,
): Promise<DownloadedFile> {
  const response = await api.post<Blob>(`${loadPath(loadId)}/document-pack`, undefined, {
    responseType: "blob",
    headers: { Accept: "application/pdf, application/json" },
  });
  const disposition: unknown = response.headers["content-disposition"];
  const fileName = typeof disposition === "string" ? fileNameFromDisposition(disposition) : null;
  return { blob: response.data, fileName: fileName ?? fallbackName };
}

export const downloadManifestPdf = (loadId: string, fallbackName: string) =>
  getFile(`${loadPath(loadId)}/manifest.pdf`, fallbackName);

export const downloadManifestXlsx = (loadId: string, fallbackName: string) =>
  getFile(
    `${loadPath(loadId)}/manifest.xlsx`,
    fallbackName,
    undefined,
    `${XLSX_TYPE}, application/json`,
  );

/** Một phiếu xuất kho 02-VT của một đơn trên xe. */
export const downloadIssueVoucher = (loadId: string, orderId: string, fallbackName: string) =>
  getFile(`${loadPath(loadId)}/orders/${encodeURIComponent(orderId)}/issue-voucher`, fallbackName);

/** "Thử quét": mã là gì — không ghi, không khoá, không ghi nhật ký. */
export async function previewLoadScan({ loadId, code }: ScanPreviewInput): Promise<ScanPreview> {
  const { data } = await api.get<unknown>(`${loadPath(loadId)}/scan-preview`, { params: { code } });
  return scanPreviewSchema.parse(data);
}

/**
 * "Gỡ lô khỏi xe" (BR-40): lô rời xe và kế hoạch (kiện về khu xuất hàng chờ kế hoạch khác), chỉ xe này tính lại sơ đồ, giữ
 * phân xe và trạng thái, bộ chứng từ phải in lại. Trả chính chuyến (vẫn ASSIGNED).
 */
export async function removeShipmentsFromLoad({
  loadId,
  expectedVersion,
  shipmentIds,
  note,
}: RemoveShipmentsInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/shipment-removals`, {
    expectedVersion,
    shipmentIds,
    note: note?.trim() || undefined,
  });
  return beLoadSchema.parse(data);
}
