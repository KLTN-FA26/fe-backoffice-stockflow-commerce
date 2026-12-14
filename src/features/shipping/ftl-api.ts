/**
 * Shipping — API chuyến nguyên xe ngoài phân xe (phân xe & tài xế ở `assignment-api.ts`, bàn giao ở `api.ts`, bộ chứng từ / gỡ
 * lô khỏi xe ở `handover-docs-api.ts`). Đặt xe, nhập tài xế, huỷ đặt xe đã bỏ (XR-2, 10/12/2026).
 *
 *   POST /fulfillment/loads/{id}/tracking-milestones  {milestone: DEPARTED | ARRIVED | RETURNED, shipmentId?, note, version}
 *        Hợp đồng P4, docs 09 §4.5, GT-16: Quản lý kho nhập thay mốc hành trình (`fulfillment-tracking-milestones:UPDATE`), cùng
 *        luật như app tài xế; ghi `enteredOnBehalf = true`. RETURNED đưa chuyến sang COMPLETED (BR-55) → 200 `LoadResponse`;
 *        400 VALIDATION_FAILED (mốc cũ PICKED_UP / IN_TRANSIT, thiếu lý do / lô); 409 TRIP_NOT_DEPARTED, TRIP_SHIPMENTS_PENDING
 *        (`details.shipmentCodes`), SHIPMENT_NOT_ON_TRIP, SHIPMENT_ALREADY_SETTLED, TRACKING_MILESTONE_ALREADY_RECORDED,
 *        TRACKING_MILESTONE_LOAD_NOT_DISPATCHED, OPTIMISTIC_LOCK
 */

import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import { beLoadSchema } from "./load-schemas";

import type { JourneyOnBehalfInput, Load } from "./types";

/** Nhập thay một mốc hành trình (hợp đồng P4): `shipmentId` chỉ gửi với ARRIVED. */
export async function recordJourneyOnBehalf({
  loadId,
  version,
  values,
}: JourneyOnBehalfInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/tracking-milestones`, {
    ...values,
    version,
  });
  return beLoadSchema.parse(data);
}
