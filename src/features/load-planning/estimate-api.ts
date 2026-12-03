/**
 * Ước tính xếp xe — API layer (BE PR #160 `LoadEstimateController`, base `/api/v1/fulfillment`):
 *
 *   POST /fulfillment/load-estimates {sources:[{type:"ORDER", id}], warehouseId?, vehicleTypeIds, selectionMode}
 *        → 201 LoadEstimate; cần `fulfillment-load-estimates:CREATE`. Đơn CONFIRMED bắt buộc `warehouseId`.
 *        422 LOAD_ESTIMATE_PACKAGING_MISSING (không dòng nào đủ dữ liệu) / LOAD_ESTIMATE_TOO_MANY_CARTONS,
 *        409 LOAD_ESTIMATE_SOURCE_NOT_ELIGIBLE / VEHICLE_TYPE_INACTIVE, 400 VALIDATION_FAILED.
 *   GET  /fulfillment/load-estimates?sourceType=ORDER&sourceId= → ước tính hiện hành; cần `:READ`;
 *        404 LOAD_ESTIMATE_NOT_FOUND khi đơn chưa có — với màn này đó là "chưa có", không phải lỗi.
 *   HOP-DONG-API-2 §C4 (LE1/LE2): `sources[0].deliveryBatchId` / `?deliveryBatchId=` ước tính một đợt giao (chỉ đợt
 *        AWAITING_STOCK / READY — 409 LOAD_ESTIMATE_BATCH_NOT_ELIGIBLE; đợt không của đơn 404 DELIVERY_BATCH_NOT_FOUND).
 *   GET  /orders/{orderId}/delivery-batches → các đợt giao của đơn (ô chọn); cần `sales-order-delivery-batches:READ`.
 *   GET  /fulfillment/vehicle-types?status=ACTIVE → loại xe đang dùng (ô chọn); cần `fulfillment-vehicle-types:READ`.
 *   GET  /fulfillment/load-estimates/order-state?orderId=[&deliveryBatchId=] (HOP-DONG-API-1 §C-W W-5, HOP-DONG-API-2 §C4)
 *        → ước tính hiện hành ở kho xuất hiện tại, hoặc ước tính cũ đã hết hiệu lực vì đổi kho — của đợt giao khi có
 *        `deliveryBatchId`, của cả đơn khi không (hai thứ không thay nhau); cần `:READ`, phạm vi = kho xuất của đơn (403 OUT_OF_DATA_SCOPE
 *        với quản lý kho khác), 409 LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN khi đơn chưa có kho xuất, 404 NOT_FOUND.
 */

import { LOAD_ESTIMATE_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  EstimateBatchScheduleSchema,
  EstimateVehicleTypePageSchema,
  LoadEstimateOrderStateSchema,
  LoadEstimateSchema,
} from "./estimate-schemas";

import type {
  CreateEstimateInput,
  EstimateBatch,
  EstimateVehicleType,
  LoadEstimate,
  LoadEstimateOrderState,
} from "./estimate-types";

export const LOAD_ESTIMATES_PATH = "/fulfillment/load-estimates";
export const LOAD_ESTIMATE_ORDER_STATE_PATH = `${LOAD_ESTIMATES_PATH}/order-state`;
export const ESTIMATE_VEHICLE_TYPES_PATH = "/fulfillment/vehicle-types";

/** Body POST: `warehouseId` chỉ gửi khi có (đơn đã release dùng kho của nó và BE từ chối kho khác). */
export function toEstimateBody(input: CreateEstimateInput) {
  return {
    sources: [
      {
        type: "ORDER",
        id: input.orderId,
        ...(input.deliveryBatchId ? { deliveryBatchId: input.deliveryBatchId } : {}),
      },
    ],
    ...(input.warehouseId ? { warehouseId: input.warehouseId } : {}),
    vehicleTypeIds: input.vehicleTypeIds,
    selectionMode: input.selectionMode,
    ...(input.fillOrderLineIds ? { fillOrderLineIds: input.fillOrderLineIds } : {}),
  };
}

export async function createLoadEstimate(input: CreateEstimateInput): Promise<LoadEstimate> {
  const { data } = await api.post<unknown>(LOAD_ESTIMATES_PATH, toEstimateBody(input));
  return LoadEstimateSchema.parse(data);
}

/**
 * Ước tính hiện hành của đơn (hoặc của một đợt giao khi có `deliveryBatchId`), null khi chưa có (404
 * LOAD_ESTIMATE_NOT_FOUND — kể cả ước tính ở kho cũ, W-4).
 */
export async function getCurrentLoadEstimate(
  orderId: string,
  signal?: AbortSignal,
  deliveryBatchId?: string | null,
): Promise<LoadEstimate | null> {
  try {
    const { data } = await api.get<unknown>(LOAD_ESTIMATES_PATH, {
      params: {
        sourceType: "ORDER",
        sourceId: orderId,
        ...(deliveryBatchId ? { deliveryBatchId } : {}),
      },
      signal,
    });
    return LoadEstimateSchema.parse(data);
  } catch (error) {
    if (error instanceof ApiError && error.code === "LOAD_ESTIMATE_NOT_FOUND") return null;
    throw error;
  }
}

/**
 * Tình trạng ước tính của đơn (hoặc của đợt giao `deliveryBatchId`) ở kho xuất hiện tại (W-5) — lỗi (403 / 409 / 404) để
 * màn quyết định ẩn hay báo. Ước tính cũ của một đợt chỉ BE trả khi hỏi đúng đợt đó: hỏi cả đơn thì không thấy.
 */
export async function getLoadEstimateOrderState(
  orderId: string,
  signal?: AbortSignal,
  deliveryBatchId?: string | null,
): Promise<LoadEstimateOrderState> {
  const { data } = await api.get<unknown>(LOAD_ESTIMATE_ORDER_STATE_PATH, {
    params: { orderId, ...(deliveryBatchId ? { deliveryBatchId } : {}) },
    signal,
  });
  return LoadEstimateOrderStateSchema.parse(data);
}

export async function listEstimateVehicleTypes(
  signal?: AbortSignal,
): Promise<EstimateVehicleType[]> {
  const { data } = await api.get<unknown>(ESTIMATE_VEHICLE_TYPES_PATH, {
    params: {
      status: "ACTIVE",
      page: 0,
      size: LOAD_ESTIMATE_LIMITS.vehicleTypesPageSize,
      sort: "name,asc",
    },
    signal,
  });
  return EstimateVehicleTypePageSchema.parse(data).items;
}

/** Các đợt giao của đơn cho ô chọn phạm vi ước tính (thứ tự theo số đợt). */
export async function listEstimateBatches(
  orderId: string,
  signal?: AbortSignal,
): Promise<EstimateBatch[]> {
  const { data } = await api.get<unknown>(
    `/orders/${encodeURIComponent(orderId)}/delivery-batches`,
    { signal },
  );
  return [...EstimateBatchScheduleSchema.parse(data).batches].sort((a, b) => a.seq - b.seq);
}
