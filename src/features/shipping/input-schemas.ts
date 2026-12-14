/**
 * Shipping — Input schemas (Thử quét, xác nhận bàn giao, gỡ lô khỏi xe; nhập thay kết quả giao ở `delivery-record-input-schema.ts`, phân xe & tài xế ở
 * `assignment-input-schema.ts`). Giới hạn độ dài theo BE `HandoverRequest` / `ShipmentRemovalRequest`. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS } from "@/constants";

/** Mã vạch kiện chỉ gồm ký tự ASCII in được, không khoảng trắng. */
export const PRINTABLE_ASCII = /^[\x21-\x7E]+$/;
const L = SHIPPING_LIMITS;

/** Ô tuỳ chọn: cắt khoảng trắng, rỗng → `undefined` (BE bỏ qua field vắng, không nhận chuỗi rỗng). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, MSG.tooLong)
    .optional()
    .transform((value) => value || undefined);

/**
 * "Thử quét" trên chuyến (BE `GET loads/{id}/scan-preview?code=`, SPEC 04/12/2026 §4.1): không ghi gì. BE 400 khi trống hoặc
 * quá 64 ký tự → chặn sớm; mã giữ nguyên (BE so không phân biệt hoa thường), bộ gõ có dấu không chặn — BE trả "Không nhận
 * ra mã" là đủ.
 */
export const scanPreviewInputSchema = z.object({
  code: z.string().trim().min(1, MSG.scanRequired).max(L.scanPreviewCodeMax, MSG.scanTooLong),
});

/**
 * Xác nhận bàn giao bằng bộ chứng từ đã in (BE `HandoverRequest`, SPEC 04/12/2026 §4.3, BR-18 / BR-37): `printId` của lần
 * in mới nhất, `confirmedDocuments` = khoá của MỌI chứng từ của lần in đó (BE 409 LOAD_DOCUMENTS_NOT_CONFIRMED nếu thiếu —
 * form chặn sớm bằng việc nút chỉ mở khi tick đủ), `note` tuỳ chọn ≤ 500. Chữ ký nằm trên giấy: không người ký, không mã
 * biên bản. Backend phải re-check.
 */
export function handoverConfirmInputSchema(documentKeys: readonly string[]) {
  return z.object({
    confirmedDocuments: z
      .array(z.string().max(80))
      .refine(
        (keys) => documentKeys.length > 0 && documentKeys.every((key) => keys.includes(key)),
        MSG.documentsNotTicked,
      ),
    note: optionalText(L.noteMax),
  });
}

/** "Gỡ lô khỏi xe" (BE `ShipmentRemovalRequest`, BR-40): 1–50 lô của biên bản xe, ghi chú tuỳ chọn ≤ 500. */
export const shipmentRemovalInputSchema = z.object({
  shipmentIds: z.array(z.string()).min(1, MSG.removalNoShipment).max(L.removalMaxShipments),
  note: optionalText(L.noteMax),
});
