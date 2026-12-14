/**
 * Shipping — API lô giao (BE `ShipmentController`).
 *
 *   GET /fulfillment/shipments?warehouseId&status&orderId&search&page&size
 *   GET /fulfillment/shipments/{id}                 → Shipment (kiện + lịch sử)
 *   POST /fulfillment/shipments/{id}/delivery-outcome — nhập thay kết quả giao (hợp đồng P5): `delivery-record-api.ts`
 *   POST /fulfillment/shipments/{id}/delivery-outcome-correction (fulfillment-delivery-corrections:UPDATE) — hợp đồng P6
 *        `OutcomeCorrectionRequest` {outcome, reason, evidenceUploadIds, reservation?, failureReason?, failureNote?, cartons?,
 *        incidents?} + `version` của lô → `ShipmentResponse` (có `corrections[]`). Thân cũ (`note`, `deliveredAt`) đã bỏ.
 * Không có bên vận chuyển (NC-3): xe gắn vào lô qua chuyến (`loadCode`).
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import { beShipmentPageSchema, beShipmentSchema } from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { OutcomeCorrectionInput, Shipment, ShipmentRow } from "./types";

export const SHIPMENTS_PATH = "/fulfillment/shipments";
const shipmentPath = (id: string) => `${SHIPMENTS_PATH}/${encodeURIComponent(id)}`;

export interface ListShipmentParams extends ListQueryParams {
  page?: number;
  size?: number;
  warehouseId?: string;
  /** BE nhận MỘT trạng thái (READY_TO_DISPATCH, HANDED_OVER, DELIVERED, DELIVERY_FAILED, RETURNED, CANCELLED). */
  status?: string;
  orderId?: string;
  /** So khớp mã lô giao. */
  search?: string;
}

export async function listShipments(
  params: ListShipmentParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ShipmentRow>> {
  const { data } = await api.get<unknown>(SHIPMENTS_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      status: params.status || undefined,
      orderId: params.orderId || undefined,
      search: params.search?.trim() || undefined,
    },
    signal,
  });
  return beShipmentPageSchema.parse(data);
}

export async function getShipment(id: string, signal?: AbortSignal): Promise<Shipment> {
  const { data } = await api.get<unknown>(shipmentPath(id), { signal });
  return beShipmentSchema.parse(data);
}

/** Quản lý kho sửa kết quả giao (docs 09 §4.3 bước 10). Bộ thùng / kết quả giống hiện hành → BE 400 NOTHING_CHANGED. */
export async function correctDeliveryOutcome({
  shipmentId,
  version,
  body,
}: OutcomeCorrectionInput): Promise<Shipment> {
  const { data } = await api.post<unknown>(
    `${shipmentPath(shipmentId)}/delivery-outcome-correction`,
    { ...body, version },
  );
  return beShipmentSchema.parse(data);
}
