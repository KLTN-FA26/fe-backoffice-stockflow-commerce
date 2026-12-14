import type { z } from "zod";

import type {
  documentPackSchema,
  handoverWarningSchema,
  packDocumentSchema,
  pendingUnloadSchema,
  trackingMilestoneSchema,
} from "./ftl-schemas";
import type { assignmentInputSchema, unassignmentInputSchema } from "./assignment-input-schema";
import type {
  assignmentOptionsSchema,
  driverCandidateSchema,
  loadAssignmentSchema,
  vehicleCandidateSchema,
} from "./assignment-schemas";
import type {
  beDeliveryFileSchema,
  beDeliveryRecordSchema,
  beRecordCartonSchema,
  beShipmentCartonSchema,
  beTransportIncidentSchema,
} from "./delivery-record-schemas";
import type { DeliveryRecordBody, DeliveryRecordFormInput } from "./delivery-record-input-schema";
import type { IncidentDraftFormInput, LoadIncidentBody } from "./incident-input-schema";
import type { journeyOnBehalfInputSchema } from "./journey-input-schema";
import type {
  OutcomeCorrectionBody,
  OutcomeCorrectionFormInput,
} from "./outcome-correction-input-schema";
import type { beOutcomeCorrectionSchema } from "./outcome-correction-schemas";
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
  beShipmentParcelSchema,
  beShipmentRowSchema,
  beShipmentSchema,
  beShipmentStepSchema,
} from "./schemas";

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
export type AssignmentOptions = z.infer<typeof assignmentOptionsSchema>;
export type VehicleCandidate = z.infer<typeof vehicleCandidateSchema>;
export type DriverCandidate = z.infer<typeof driverCandidateSchema>;
export type LoadAssignment = z.infer<typeof loadAssignmentSchema>;

/** Trạng thái chuyến BE gửi — gồm "UNKNOWN" khi BE thêm giá trị mới. */
export type LoadApiStatus = Load["status"];
export type ShipmentApiStatusValue = ShipmentRow["status"];

export type AssignmentFormInput = z.input<typeof assignmentInputSchema>;
export type AssignmentValues = z.output<typeof assignmentInputSchema>;
export type UnassignmentValues = z.output<typeof unassignmentInputSchema>;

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

/* ── Kết quả giao từng thùng, sự cố vận chuyển (hợp đồng P5) ───────────── */

export type ShipmentCarton = z.infer<typeof beShipmentCartonSchema>;
export type DeliveryRecord = z.infer<typeof beDeliveryRecordSchema>;
export type DeliveryRecordCarton = z.infer<typeof beRecordCartonSchema>;
export type DeliveryFile = z.infer<typeof beDeliveryFileSchema>;
export type TransportIncident = z.infer<typeof beTransportIncidentSchema>;
export type {
  DeliveryRecordBody,
  DeliveryRecordFormInput,
  IncidentDraftFormInput,
  LoadIncidentBody,
};

/** Nhập thay kết quả giao (GT-16): `version` của LÔ trên màn (409 OPTIMISTIC_LOCK nếu đã đổi). */
export interface DeliveryRecordInput {
  shipmentId: string;
  version: number;
  body: DeliveryRecordBody;
}

/* ── Quản lý kho sửa kết quả giao, huỷ / sửa sự cố (hợp đồng P6) ───────── */

export type OutcomeCorrection = z.infer<typeof beOutcomeCorrectionSchema>;
export type { OutcomeCorrectionBody, OutcomeCorrectionFormInput };

/** Sửa kết quả giao (09 §4.3 bước 10): `version` của LÔ trên màn (409 OPTIMISTIC_LOCK nếu đã đổi). */
export interface OutcomeCorrectionInput {
  shipmentId: string;
  version: number;
  body: OutcomeCorrectionBody;
}

/** Huỷ sự cố (`POST loads/{id}/incidents/{incidentId}/cancellation`): lý do bắt buộc ≤ 500. */
export interface CancelIncidentInput {
  loadId: string;
  incidentId: string;
  reason: string;
}

/** Sửa thùng của sự cố (`PUT loads/{id}/incidents/{incidentId}/packages`): ≥ 1 thùng của chuyến. */
export interface IncidentPackagesInput {
  loadId: string;
  incidentId: string;
  packageIds: readonly string[];
}

/** Ghi sự cố rời trên chuyến (BR-53): `version` của CHUYẾN trên màn. */
export interface LoadIncidentInput {
  loadId: string;
  version: number;
  body: LoadIncidentBody;
}

/** Phân (lại) xe & tài xế (hợp đồng P2 `POST loads/{id}/assignment`): `version` của chuyến trên màn (409 OPTIMISTIC_LOCK). */
export interface AssignLoadInput {
  loadId: string;
  version: number;
  values: AssignmentValues;
}

/** Bỏ phân xe (hợp đồng P2 `POST loads/{id}/unassignment`): lý do bắt buộc (BR-49). */
export interface UnassignLoadInput {
  loadId: string;
  version: number;
  reason: string;
}

export type JourneyOnBehalfFormInput = z.input<typeof journeyOnBehalfInputSchema>;
export type JourneyOnBehalfValues = z.output<typeof journeyOnBehalfInputSchema>;

/**
 * Nhập thay mốc hành trình (hợp đồng P4 `POST loads/{id}/tracking-milestones`, GT-16): thân `{milestone, shipmentId?, note,
 * version}`; `version` của chuyến trên màn (409 OPTIMISTIC_LOCK nếu đã đổi).
 */
export interface JourneyOnBehalfInput {
  loadId: string;
  version: number;
  values: JourneyOnBehalfValues;
}
