import type { z } from "zod";

import type { TrackingMilestoneCode } from "@/constants";

import type {
  documentPackSchema,
  handoverWarningSchema,
  packDocumentSchema,
  pendingUnloadSchema,
  trackingMilestoneSchema,
} from "./ftl-schemas";
import type { bookingInputSchema } from "./booking-input-schema";
import type { carrierInputSchema } from "./carrier-schemas";
import type {
  cancelBookingInputSchema,
  deliveryOutcomeInputSchema,
  driverInputSchema,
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
import type { scanPreviewSchema } from "./scan-preview-schemas";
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
export type DocumentPack = z.infer<typeof documentPackSchema>;
export type PackDocument = z.infer<typeof packDocumentSchema>;
export type ScanPreview = z.infer<typeof scanPreviewSchema>;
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

export type DriverFormInput = z.input<typeof driverInputSchema>;
export type DriverValues = z.output<typeof driverInputSchema>;
export type WaybillFormInput = z.input<ReturnType<typeof waybillInputSchema>>;
export type WaybillValues = z.output<ReturnType<typeof waybillInputSchema>>;
export type CarrierFormInput = z.input<typeof carrierInputSchema>;
export type CarrierValues = z.output<typeof carrierInputSchema>;
export type BookingFormInput = z.input<typeof bookingInputSchema>;
export type BookingValues = z.output<typeof bookingInputSchema>;
export type CancelBookingValues = z.output<typeof cancelBookingInputSchema>;
export type DeliveryOutcomeFormInput = z.input<typeof deliveryOutcomeInputSchema>;
export type DeliveryOutcomeValues = z.output<typeof deliveryOutcomeInputSchema>;

/**
 * Thân `POST loads/{id}/handover` (BE `HandoverRequest`, SPEC 04/12/2026 §4.3): `version` của chuyến lúc mở hộp thoại (409
 * OPTIMISTIC_LOCK nếu đã đổi), `printId` của lần in tick, khoá mọi chứng từ của lần in đó, ghi chú tuỳ chọn.
 */
export interface HandoverLoadInput {
  loadId: string;
  version: number;
  printId: string;
  confirmedDocuments: readonly string[];
  note?: string;
}

/** Thân `POST loads/{id}/shipment-removals` (BE `ShipmentRemovalRequest`, "Gỡ lô khỏi xe", BR-40). */
export interface RemoveShipmentsInput {
  loadId: string;
  /** `version` của chuyến trên màn (409 OPTIMISTIC_LOCK nếu đã đổi). */
  expectedVersion: number;
  shipmentIds: readonly string[];
  note?: string;
}

/** In bộ chứng từ bàn giao (`POST loads/{id}/document-pack`) — tên file dựng từ mã chuyến. */
export interface PrintDocumentPackInput {
  loadId: string;
  loadCode: string;
}

export interface ScanPreviewInput {
  loadId: string;
  code: string;
}

export interface RecordOutcomeInput {
  shipmentId: string;
  /** `evidenceUploadIds`: bắt buộc 1–5 với DELIVERED, không gửi với kết quả khác (✅ chốt lại 04/12/2026). */
  values: DeliveryOutcomeValues & { evidenceUploadIds?: string[] };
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
