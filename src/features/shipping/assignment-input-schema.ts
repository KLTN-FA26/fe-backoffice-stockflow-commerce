/**
 * Shipping — form phân xe & tài xế và bỏ phân xe (hợp đồng P2: `POST /loads/{id}/assignment`, `POST /loads/{id}/unassignment`;
 * docs 09 §4.2 bước 6, BR-42, BR-49). Backend phải re-check mọi rule dưới đây (xe đúng loại / cùng kho / AVAILABLE, tài xế
 * ACTIVE cùng kho, không trùng chuyến).
 */

import { z } from "zod";

import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS as L } from "@/constants";

import { optionalText } from "./input-schemas";

/**
 * BR-42: form chỉ có chọn xe + chọn tài xế (id từ danh mục — không gõ biển số / tên tự do, không giá, không hãng) + ghi chú tuỳ
 * chọn ≤ 500. BR-49: ứng viên đang ở chuyến khác bị khoá ngay trên combobox (`assignment-selectors.ts`).
 */
export const assignmentInputSchema = z.object({
  vehicleId: z.string().trim().min(1, MSG.vehicleRequired),
  driverUserId: z.string().trim().min(1, MSG.driverRequired),
  note: optionalText(L.assignmentNoteMax),
});

/** BR-49: bỏ phân xe (ASSIGNED → PLANNED) bắt buộc lý do ≤ 500, chỉ trước bàn giao. */
export const unassignmentInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, MSG.unassignReasonRequired)
    .max(L.unassignReasonMax, MSG.tooLong),
});
