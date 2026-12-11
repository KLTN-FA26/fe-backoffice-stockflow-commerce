/**
 * Shipping — API phân xe & tài xế cho chuyến (hợp đồng P2; BE `DispatchController`). Ghi cần quyền điều vận của chuyến
 * (`fulfillment-dispatch:UPDATE`), đọc lịch sử cần quyền đọc chuyến.
 *
 *   GET  /fulfillment/loads/{id}/assignment-options  → AssignmentOptionsResponse (xe, tài xế kèm thông tin bận; loại xe chỉ đọc)
 *   POST /fulfillment/loads/{id}/assignment          {vehicleId, driverUserId, note?, version} → LoadResponse (ASSIGNED);
 *        gọi lại khi chuyến đang ASSIGNED = phân lại (đổi xe / tài xế), ghi lịch sử
 *   POST /fulfillment/loads/{id}/unassignment        {reason, version} → LoadResponse (PLANNED)
 *   GET  /fulfillment/loads/{id}/assignments         → LoadAssignmentResponse[] (mới nhất trước)
 * Lỗi 409: LOAD_VEHICLE_NOT_ELIGIBLE, LOAD_DRIVER_NOT_ELIGIBLE, LOAD_VEHICLE_BUSY, LOAD_DRIVER_BUSY, INVALID_LOAD_TRANSITION,
 * OPTIMISTIC_LOCK (xem `errors.ts`).
 */

import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import { assignmentOptionsSchema, loadAssignmentListSchema } from "./assignment-schemas";
import { beLoadSchema } from "./load-schemas";

import type {
  AssignLoadInput,
  AssignmentOptions,
  Load,
  LoadAssignment,
  UnassignLoadInput,
} from "./types";

export async function getAssignmentOptions(
  loadId: string,
  signal?: AbortSignal,
): Promise<AssignmentOptions> {
  const { data } = await api.get<unknown>(`${loadPath(loadId)}/assignment-options`, { signal });
  return assignmentOptionsSchema.parse(data);
}

/** Phân (hoặc phân lại) xe & tài xế: chuyến → ASSIGNED; biển số / tài xế được chụp lại lên chuyến (q2). */
export async function assignLoad({ loadId, version, values }: AssignLoadInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/assignment`, {
    vehicleId: values.vehicleId,
    driverUserId: values.driverUserId,
    ...(values.note ? { note: values.note } : {}),
    version,
  });
  return beLoadSchema.parse(data);
}

/** Bỏ phân xe (có lý do): chuyến về PLANNED, xe và tài xế rảnh lại. */
export async function unassignLoad({ loadId, version, reason }: UnassignLoadInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/unassignment`, { reason, version });
  return beLoadSchema.parse(data);
}

export async function listLoadAssignments(
  loadId: string,
  signal?: AbortSignal,
): Promise<LoadAssignment[]> {
  const { data } = await api.get<unknown>(`${loadPath(loadId)}/assignments`, { signal });
  return loadAssignmentListSchema.parse(data);
}
