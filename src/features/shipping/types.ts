import type { z } from "zod";

import type { TrackingMilestoneCode, UnloadReasonCode } from "@/constants";

import type {
  handoverWarningSchema,
  pendingUnloadSchema,
  trackingMilestoneSchema,
} from "./ftl-schemas";
import type { bookingInputSchema } from "./booking-input-schema";
import type { carrierInputSchema } from "./carrier-schemas";
import type {
  cancelBookingInputSchema,
  deliveryOutcomeInputSchema,
  driverInputSchema,
  handoverInputSchema,
  scanPackageInputSchema,
  waybillInputSchema,
} from "./input-schemas";
import type {
  beLoadParcelSchema,
  beLoadRowSchema,
  beLoadSchema,
  beLoadShipmentSchema,
  beManifestSchema,
  beManifestShipmentSchema,
} from "./load-schemas";
import type {
  beWaybillChangeSchema,
  beWaybillImportLineSchema,
  beWaybillImportRowSchema,
  beWaybillImportSchema,
  waybillImportFileInputSchema,
  waybillImportPreviewInputSchema,
} from "./waybill-schemas";
import type {
  beCarrierSchema,
  beShipmentParcelSchema,
  beShipmentRowSchema,
  beShipmentSchema,
  beShipmentStepSchema,
} from "./schemas";

export type Carrier = z.infer<typeof beCarrierSchema>;
export type ShipmentRow = z.infer<typeof beShipmentRowSchema>;
export type Shipment = z.infer<typeof beShipmentSchema>;
export type ShipmentParcel = z.infer<typeof beShipmentParcelSchema>;
export type ShipmentStep = z.infer<typeof beShipmentStepSchema>;

export type Load = z.infer<typeof beLoadSchema>;
export type LoadRow = z.infer<typeof beLoadRowSchema>;
export type LoadShipment = z.infer<typeof beLoadShipmentSchema>;
export type LoadParcel = z.infer<typeof beLoadParcelSchema>;
export type HandoverWarning = z.infer<typeof handoverWarningSchema>;
export type TrackingMilestone = z.infer<typeof trackingMilestoneSchema>;
export type PendingUnload = z.infer<typeof pendingUnloadSchema>;
export type Manifest = z.infer<typeof beManifestSchema>;
export type ManifestShipment = z.infer<typeof beManifestShipmentSchema>;
export type WaybillChange = z.infer<typeof beWaybillChangeSchema>;
export type WaybillImport = z.infer<typeof beWaybillImportSchema>;
export type WaybillImportLine = z.infer<typeof beWaybillImportLineSchema>;
export type WaybillImportRow = z.infer<typeof beWaybillImportRowSchema>;

/** Trạng thái chuyến BE gửi — gồm "UNKNOWN" khi BE thêm giá trị mới. */
export type LoadApiStatus = Load["status"];
export type ShipmentApiStatusValue = ShipmentRow["status"];

export type HandoverFormInput = z.input<ReturnType<typeof handoverInputSchema>>;
export type HandoverValues = z.output<ReturnType<typeof handoverInputSchema>>;
export type DriverFormInput = z.input<typeof driverInputSchema>;
export type DriverValues = z.output<typeof driverInputSchema>;
export type WaybillFormInput = z.input<ReturnType<typeof waybillInputSchema>>;
export type WaybillValues = z.output<ReturnType<typeof waybillInputSchema>>;
export type CarrierFormInput = z.input<typeof carrierInputSchema>;
export type CarrierValues = z.output<typeof carrierInputSchema>;
export type BookingFormInput = z.input<typeof bookingInputSchema>;
export type BookingValues = z.output<typeof bookingInputSchema>;
export type CancelBookingValues = z.output<typeof cancelBookingInputSchema>;
export type ScanPackageValues = z.output<typeof scanPackageInputSchema>;
export type DeliveryOutcomeFormInput = z.input<typeof deliveryOutcomeInputSchema>;
export type DeliveryOutcomeValues = z.output<typeof deliveryOutcomeInputSchema>;

export interface ScanPackageInput {
  loadId: string;
  packageCode: string;
  /** Một id cho một lần quét: gửi lại cùng mã (retry) dùng lại id, BE không ghi lần quét thứ hai. */
  scanId: string;
}

export interface UnscanInput {
  loadId: string;
  packageId: string;
}

export interface HandoverLoadInput {
  loadId: string;
  /** `version` của chuyến trên màn hai bên ký — 409 OPTIMISTIC_LOCK nếu đã đổi. */
  version: number;
  values: Omit<HandoverValues, "driverName">;
}

export interface RecordOutcomeInput {
  shipmentId: string;
  values: DeliveryOutcomeValues;
}

/**
 * Thân `POST loads/{id}/booking` (BE `BookingRequest`, BE #569): hãng, giá đã thoả thuận chưa VAT (bắt buộc) và biển số /
 * tài xế / mã vận đơn nếu đã có. BE bỏ `pickupAt`, `stopShipmentIds` (không còn đặt xe qua API hãng).
 */
export interface BookingRequestBody {
  carrierId: string;
  vehiclePlate?: string;
  driverName?: string;
  driverPhone?: string;
  waybillNo?: string;
  /** VC-11: giá đã thoả thuận, chưa VAT, số VND nguyên — bắt buộc với mọi hãng (form chặn thiếu; BE 400 nếu thiếu). */
  agreedPrice?: number;
}

/** Đặt xe / sửa thông tin đặt xe của một xe trong kế hoạch. */
export interface BookLoadInput {
  loadId: string;
  values: BookingRequestBody;
}

/** Thân `POST loads/{id}/tracking-milestones` (BE `TrackingMilestoneRequest`, BE #569): `reportedAt` = lúc hãng báo (Instant ISO). */
export interface RecordMilestoneInput {
  loadId: string;
  milestone: TrackingMilestoneCode;
  reportedAt: string;
}

/** Nhập tài xế của chuyến (BE `DriverRequest`, `PUT loads/{id}/driver`). */
export interface RecordDriverInput {
  loadId: string;
  values: DriverValues;
}

/** Nhập tay mã vận đơn của chuyến (BE `WaybillRequest`); sau khi rời kho là sửa mã, kèm `reason`. */
export interface RecordWaybillInput {
  loadId: string;
  values: WaybillValues;
}

export type WaybillImportPreviewInput = z.infer<typeof waybillImportPreviewInputSchema>;
export type WaybillImportFileInput = z.infer<typeof waybillImportFileInputSchema>;

export type { SaveCarrierInput } from "./carrier-request-schemas";

export interface CancelBookingInput {
  loadId: string;
  reason: string;
}

export interface StartLoadingInput {
  loadId: string;
}

/** Dỡ một kiện của đơn đã huỷ khỏi xe: mã in trên nhãn. */
export interface UnloadPackageInput {
  loadId: string;
  packageCode: string;
}

/** Huỷ có kiểm soát MỘT xe đang xếp hàng (SCRUM-474 UNLOAD-DESIGN): mã lý do + ghi chú. */
export interface ControlledCancelLoadInput {
  loadId: string;
  reasonCode: UnloadReasonCode;
  note: string;
  /** Lô giao gỡ khỏi xe cùng lần huỷ (docs 09 §4.2 bước 9, BR-14 — `REMOVED_FROM_VEHICLE`); trống = giữ nguyên sơ đồ. */
  removedShipmentIds?: readonly string[];
}

/** Xác nhận dỡ một kiện không cần quét vì nhãn hỏng (quản lý kho): chọn theo `packageId`, ghi chú không bắt buộc. */
export interface OverrideUnloadInput {
  loadId: string;
  packageId: string;
  note?: string;
}

/** Kết quả huỷ có kiểm soát một xe: chuyến đã huỷ và chuyến thay thế (Chưa đặt xe, cùng sơ đồ). */
export interface ControlledCancelResult {
  cancelled: Load;
  replacement: Load | null;
}
