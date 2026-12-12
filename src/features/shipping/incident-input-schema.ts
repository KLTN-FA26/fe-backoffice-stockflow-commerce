/**
 * Shipping — sự cố vận chuyển (docs 09 §4.3 bước 9, BR-53; hợp đồng P5 `IncidentDraft` / `IncidentRequest`): loại
 * (mất / hư / khác), nguyên nhân ≤ 1000, ≥ 1 thùng, ảnh tuỳ chọn. Dùng trong lệnh nhập thay kết quả giao và khi Quản lý kho
 * ghi sự cố rời trên trang chuyến (`POST /fulfillment/loads/{id}/incidents`). Backend phải re-check.
 */

import { z } from "zod";

import {
  DELIVERY_RECORD_FIELD_MESSAGES as MSG,
  DELIVERY_RECORD_LIMITS as L,
  INCIDENT_TYPES,
} from "@/constants";

/** Một sự cố (BR-53): trách nhiệm tài xế / bảo hiểm xử lý ngoài hệ thống — hệ thống chỉ lưu hồ sơ. */
export const incidentDraftShape = z.object({
  type: z.enum(INCIDENT_TYPES, { error: MSG.incidentTypeRequired }),
  cause: z.string().trim().min(1, MSG.incidentCauseRequired).max(L.incidentCauseMax, MSG.tooLong),
  packageIds: z.array(z.string()).min(1, MSG.incidentCartonsRequired),
  photoUploadIds: z.array(z.string()),
});

/**
 * Sự cố rời trên trang chuyến: `shipmentId` gửi khi mọi thùng đã chọn thuộc cùng một lô (hợp đồng: tuỳ chọn); ảnh để trống —
 * hợp đồng chưa có đường tải file cho sự cố của chuyến trên web.
 */
export function loadIncidentInputSchema(shipmentOf: (packageId: string) => string | undefined) {
  return incidentDraftShape.transform((value) => {
    const shipments = new Set(value.packageIds.map(shipmentOf));
    const [only] = [...shipments];
    return {
      type: value.type,
      cause: value.cause,
      packageIds: value.packageIds,
      shipmentId: shipments.size === 1 ? only : undefined,
    };
  });
}

export type IncidentDraftFormInput = z.input<typeof incidentDraftShape>;
export type LoadIncidentBody = z.output<ReturnType<typeof loadIncidentInputSchema>>;

/** Sửa thùng của sự cố (hợp đồng P6 `PUT loads/{id}/incidents/{incidentId}/packages`): ≥ 1 thùng của chuyến (BR-53). */
export const incidentPackagesInputSchema = z.object({
  packageIds: z.array(z.string()).min(1, MSG.incidentCartonsRequired),
});
export type IncidentPackagesFormInput = z.input<typeof incidentPackagesInputSchema>;
