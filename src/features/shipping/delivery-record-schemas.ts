/**
 * Shipping — zod DTO kết quả giao từng shipment / từng thùng và sự cố vận chuyển (hợp đồng P5 §Đọc; docs 09 §4.3, BR-50,
 * BR-52, BR-53). BE bỏ null khỏi JSON → trường tuỳ chọn `.nullish()`; enum khoan dung (`UNKNOWN`) để giá trị BE thêm sau
 * không làm hỏng cả trang. Lý do giao thất bại / từ chối giữ chuỗi thô: lý do cũ (LOST, DAMAGED, LATE) vẫn đọc được.
 */

import { z } from "zod";

import { CARTON_OUTCOMES, DELIVERY_RESULTS, INCIDENT_TYPES } from "@/constants";

import { count, isoInstant, tolerantEnum } from "./schema-primitives";

/** Một file của kết quả giao (POD, ảnh giao thất bại, ảnh thùng, ảnh sự cố) — tải qua `…/files/{fileId}/download-url`. */
export const beDeliveryFileSchema = z.object({
  fileId: z.string().min(1),
  fileName: z.string(),
  contentType: z.string().nullish(),
});

/** `GET …/shipments/{id}/cartons` — các thùng của lô trên chuyến. */
export const beShipmentCartonSchema = z.object({
  packageId: z.string(),
  labelCode: z.string(),
  lpn: z.string().nullish(),
  sku: z.string().nullish(),
  productName: z.string().nullish(),
});
export const beShipmentCartonListSchema = z.array(beShipmentCartonSchema);

/** Kết quả một thùng đã ghi (BR-52). */
export const beRecordCartonSchema = beShipmentCartonSchema.extend({
  outcome: tolerantEnum(CARTON_OUTCOMES),
  refusalReason: z.string().nullish(),
  note: z.string().nullish(),
  photos: z.array(beDeliveryFileSchema).default([]),
});

/**
 * P6 `deliveryRecord.current` — kết quả hiện hành sau các lần Quản lý kho sửa (docs 09 §4.3 bước 10). Bản ghi của tài xế bên
 * ngoài giữ nguyên. `status` là trạng thái lô (DELIVERED / DELIVERED_WITH_EXCEPTIONS / DELIVERY_FAILED) — chuỗi thô, nhãn tra bảng.
 */
export const beCurrentResultSchema = z.object({
  status: z.string(),
  cartons: z.array(beRecordCartonSchema).default([]),
  receivedCartons: count,
  refusedCartons: count,
  missingCartons: count,
});

/** `ShipmentResponse.deliveryRecord` — một bản ghi mỗi shipment (BR-50); `enteredOnBehalf` = Quản lý kho nhập thay (GT-16). */
export const beDeliveryRecordSchema = z.object({
  result: tolerantEnum(DELIVERY_RESULTS),
  recordedAt: isoInstant,
  recordedByName: z.string().nullish(),
  enteredOnBehalf: z.boolean(),
  onBehalfNote: z.string().nullish(),
  /** Ngày giao (giờ Việt Nam, `YYYY-MM-DD`) — ngày lập hoá đơn (docs 21 §4.1). */
  deliveredOn: z.string().nullish(),
  failureReason: z.string().nullish(),
  failureNote: z.string().nullish(),
  reservation: z.string().nullish(),
  podFiles: z.array(beDeliveryFileSchema).default([]),
  evidenceFiles: z.array(beDeliveryFileSchema).default([]),
  cartons: z.array(beRecordCartonSchema).default([]),
  receivedCartons: count,
  refusedCartons: count,
  missingCartons: count,
  /** P6: vắng khi BE cũ (chưa có lần sửa nào thì bằng bản ghi của tài xế). */
  current: beCurrentResultSchema.nullish(),
});

/** Trải vào `beShipmentSchema`: lô chưa có kết quả (hoặc BE cũ) → vắng. */
export const deliveryRecordFields = {
  deliveryRecord: beDeliveryRecordSchema.nullish(),
};

/** `LoadResponse.incidents[]` — sự cố vận chuyển của chuyến (BR-53). */
export const beTransportIncidentSchema = z.object({
  incidentId: z.string(),
  type: tolerantEnum(INCIDENT_TYPES),
  cause: z.string(),
  shipmentCode: z.string().nullish(),
  packages: z.array(
    z.object({ packageId: z.string(), labelCode: z.string(), lpn: z.string().nullish() }),
  ),
  photos: z.array(beDeliveryFileSchema).default([]),
  recordedAt: isoInstant,
  recordedByName: z.string().nullish(),
  enteredByManager: z.boolean(),
  cancelledAt: isoInstant.nullish(),
});

/** Trải vào `beLoadSchema`: BE cũ chưa trả → `[]`. */
export const incidentLoadFields = {
  incidents: z
    .array(beTransportIncidentSchema)
    .nullish()
    .transform((incidents) => incidents ?? []),
};
