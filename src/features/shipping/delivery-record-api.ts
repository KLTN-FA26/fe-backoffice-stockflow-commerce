/**
 * Shipping — API kết quả giao từng thùng và sự cố vận chuyển (hợp đồng P5, docs 09 §4.3, BR-50, BR-52, BR-53, GT-16).
 *
 *   GET  /fulfillment/shipments/{id}/cartons            (fulfillment-shipments:READ) → thùng của lô trên chuyến
 *   POST /fulfillment/shipments/{id}/delivery-outcome   (fulfillment-delivery-outcomes:UPDATE) `DeliveryRecordRequest` +
 *        `onBehalfNote`; `version` của LÔ → `ShipmentResponse`. Thân cũ (`outcome`, `deliveredAt`…) đã bỏ.
 *   POST /fulfillment/loads/{id}/incidents              (fulfillment-tracking-milestones:UPDATE) `IncidentRequest` →
 *        `LoadResponse`
 *   POST /fulfillment/loads/{id}/incidents/{incidentId}/cancellation `{reason}` / PUT …/incidents/{incidentId}/packages
 *        `{packageIds}` (hợp đồng P6, fulfillment-delivery-outcomes:UPDATE) → `LoadResponse`
 *   GET  …/shipments/{id}/files/{fileId}/download-url, …/loads/{id}/files/{fileId}/download-url → link tải ngắn hạn
 *        (ASSUMPTION: hợp đồng ghi "`.../files/{fileId}/download-url` như POD" — đặt dưới lô / chuyến sở hữu file)
 * Lỗi: 409 SHIPMENT_ALREADY_SETTLED, OPTIMISTIC_LOCK; 400 DELIVERY_CARTONS_INCOMPLETE, DELIVERY_EXCEPTION_SHAPE,
 * DELIVERY_INCIDENT_REQUIRED, DELIVERY_FILES_INVALID, DELIVERY_REASON_RETIRED, VALIDATION_FAILED.
 */

import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import { beDownloadLinkSchema } from "./attached-files-schemas";
import { beShipmentCartonListSchema } from "./delivery-record-schemas";
import { beLoadSchema } from "./load-schemas";
import { beShipmentSchema } from "./schemas";
import { SHIPMENTS_PATH } from "./shipment-api";

import type {
  CancelIncidentInput,
  DeliveryRecordInput,
  IncidentPackagesInput,
  Load,
  LoadIncidentInput,
  Shipment,
  ShipmentCarton,
} from "./types";

const shipmentPath = (id: string) => `${SHIPMENTS_PATH}/${encodeURIComponent(id)}`;

export async function listShipmentCartons(
  shipmentId: string,
  signal?: AbortSignal,
): Promise<ShipmentCarton[]> {
  const { data } = await api.get<unknown>(`${shipmentPath(shipmentId)}/cartons`, { signal });
  return beShipmentCartonListSchema.parse(data);
}

/** Nhập thay kết quả giao (GT-16). Mỗi lô ghi một lần — BE 409 SHIPMENT_ALREADY_SETTLED nếu đã có kết quả. */
export async function recordDeliveryOnBehalf({
  shipmentId,
  version,
  body,
}: DeliveryRecordInput): Promise<Shipment> {
  const { data } = await api.post<unknown>(`${shipmentPath(shipmentId)}/delivery-outcome`, {
    ...body,
    version,
  });
  return beShipmentSchema.parse(data);
}

/** Quản lý kho ghi sự cố vận chuyển rời trên chuyến (BR-53, `enteredByManager`). */
export async function recordLoadIncident({
  loadId,
  version,
  body,
}: LoadIncidentInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/incidents`, { ...body, version });
  return beLoadSchema.parse(data);
}

const incidentPath = (loadId: string, incidentId: string) =>
  `${loadPath(loadId)}/incidents/${encodeURIComponent(incidentId)}`;

/** Huỷ sự cố (P6): sự cố giữ trong hồ sơ, ghi đã huỷ. Thùng thiếu / hư mất sự cố phủ → BE 400 DELIVERY_INCIDENT_REQUIRED. */
export async function cancelLoadIncident({
  loadId,
  incidentId,
  reason,
}: CancelIncidentInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${incidentPath(loadId, incidentId)}/cancellation`, {
    reason,
  });
  return beLoadSchema.parse(data);
}

/** Sửa danh sách thùng của sự cố (P6). */
export async function updateIncidentPackages({
  loadId,
  incidentId,
  packageIds,
}: IncidentPackagesInput): Promise<Load> {
  const { data } = await api.put<unknown>(`${incidentPath(loadId, incidentId)}/packages`, {
    packageIds,
  });
  return beLoadSchema.parse(data);
}

/** Chủ của file: lô giao (POD, ảnh thất bại, ảnh thùng) hay chuyến (ảnh sự cố). */
export type DeliveryFileOwner = { kind: "shipment" | "load"; id: string };

export async function getDeliveryFileLink(owner: DeliveryFileOwner, fileId: string) {
  const base = owner.kind === "shipment" ? shipmentPath(owner.id) : loadPath(owner.id);
  const { data } = await api.get<unknown>(
    `${base}/files/${encodeURIComponent(fileId)}/download-url`,
  );
  return beDownloadLinkSchema.parse(data).url;
}
