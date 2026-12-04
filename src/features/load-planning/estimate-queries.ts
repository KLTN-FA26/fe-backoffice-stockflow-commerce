/** Ước tính xếp xe — query hooks + mutation (React Query). */

import { useQueries, useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";

import {
  createLoadEstimate,
  getCurrentLoadEstimate,
  getLoadEstimateOrderState,
  listEstimateBatches,
  listEstimateVehicleTypes,
} from "./estimate-api";

import type {
  CreateEstimateInput,
  EstimateBatch,
  EstimateVehicleType,
  LoadEstimate,
  LoadEstimateOrderState,
} from "./estimate-types";

export const loadEstimateKeys = {
  all: ["fulfillment-load-estimates"] as const,
  current: (orderId: string) => [...loadEstimateKeys.all, "current", orderId] as const,
  /** Ước tính hiện hành của một đợt giao (HOP-DONG-API-2 §C4 LE2) — khoá riêng, không lẫn với ước tính cả đơn. */
  currentOfBatch: (orderId: string, deliveryBatchId: string) =>
    [...loadEstimateKeys.all, "current", orderId, "batch", deliveryBatchId] as const,
  batches: (orderId: string) => [...loadEstimateKeys.all, "batches", orderId] as const,
  /** Tình trạng ước tính (W-5) của cả đơn (`null`) hoặc của một đợt giao — mỗi phạm vi một khoá. */
  orderState: (orderId: string, deliveryBatchId: string | null = null) =>
    [...loadEstimateKeys.all, "order-state", orderId, deliveryBatchId] as const,
  /**
   * Ô chọn loại xe dùng chung root `SHARED_QUERY_ROOTS.vehicleTypes` với danh mục loại xe (feature `vehicle-type`, không
   * import chéo): thêm / sửa / ngừng dùng một loại xe làm mới luôn ô chọn này.
   */
  vehicleTypes: () => [SHARED_QUERY_ROOTS.vehicleTypes, "estimate-options"] as const,
};

/** Chỉ retry lỗi tạm thời (mạng / 5xx), tối đa 2 lần — 4xx (kể cả 403 thiếu quyền) lặp lại y hệt. */
function retryTransient(failureCount: number, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.isClientError) return false;
  return failureCount < 2;
}

/**
 * Ước tính hiện hành của đơn, hoặc của đợt giao `deliveryBatchId` (null = chưa có). Cần `fulfillment-load-estimates:READ`
 * — `enabled` do người gọi quyết.
 */
export function useCurrentEstimate(
  orderId: string,
  enabled: boolean,
  deliveryBatchId: string | null = null,
) {
  return useQuery<LoadEstimate | null, ApiError>({
    queryKey: deliveryBatchId
      ? loadEstimateKeys.currentOfBatch(orderId, deliveryBatchId)
      : loadEstimateKeys.current(orderId),
    queryFn: ({ signal }) => getCurrentLoadEstimate(orderId, signal, deliveryBatchId),
    ...QUERY_TIMES.detail,
    enabled,
    retry: retryTransient,
  });
}

/**
 * Thẻ "Xếp xe" của đơn (W-5): ước tính hiện hành ở kho xuất hiện tại hoặc ước tính cũ đã hết hiệu lực. Cần
 * `fulfillment-load-estimates:READ` — `enabled` do người gọi quyết, không có quyền thì không gọi. Kho xuất có thể vừa đổi
 * (Sale chọn lại kho ở màn khác) nên luôn hỏi lại khi thẻ mở (`staleTime` 0); ước tính mới (POST) làm mới qua `all`.
 * `deliveryBatchId` hỏi tình trạng của một đợt giao (HOP-DONG-API-2 §C4, E-BO10) thay vì cả đơn.
 */
export function useLoadEstimateOrderState(
  orderId: string,
  enabled: boolean,
  deliveryBatchId: string | null = null,
) {
  return useQuery<LoadEstimateOrderState, ApiError>({
    queryKey: loadEstimateKeys.orderState(orderId, deliveryBatchId),
    queryFn: ({ signal }) => getLoadEstimateOrderState(orderId, signal, deliveryBatchId),
    ...QUERY_TIMES.detail,
    staleTime: 0,
    enabled: enabled && !!orderId,
    retry: retryTransient,
  });
}

/**
 * Ước tính hiện hành của nhiều đơn cùng lúc (màn lập kế hoạch lấy loại xe mặc định từ ước tính của các đơn có lô đã chọn).
 * Cùng khoá với `useCurrentEstimate` nên dùng chung bộ nhớ đệm; đơn chưa có ước tính cho `null`, lỗi (vd thiếu quyền) bị
 * bỏ qua — ước tính chỉ để gợi ý (docs 09 BR-20), không bao giờ chặn việc lập kế hoạch.
 */
export function useCurrentEstimates(orderIds: readonly string[], enabled: boolean) {
  return useQueries({
    queries: orderIds.map((orderId) => ({
      queryKey: loadEstimateKeys.current(orderId),
      queryFn: ({ signal }: { signal: AbortSignal }) => getCurrentLoadEstimate(orderId, signal),
      ...QUERY_TIMES.detail,
      enabled,
      retry: retryTransient,
    })),
    combine: (results) => results.flatMap((result) => (result.data ? [result.data] : [])),
  });
}

/**
 * Đợt giao của đơn cho ô chọn "Cả đơn / Đợt N" (E-BO10). Cần `sales-order-delivery-batches:READ` — không có thì không gọi,
 * ngăn kéo chỉ ước tính cả đơn. Lịch giao đổi theo kho (bàn giao, đóng) nên hỏi lại mỗi lần mở.
 */
export function useEstimateBatches(orderId: string, enabled: boolean) {
  return useQuery<EstimateBatch[], ApiError>({
    queryKey: loadEstimateKeys.batches(orderId),
    queryFn: ({ signal }) => listEstimateBatches(orderId, signal),
    ...QUERY_TIMES.detail,
    staleTime: 0,
    enabled: enabled && !!orderId,
    retry: retryTransient,
  });
}

/** Loại xe đang dùng cho ô chọn; `enabled` để chỉ gọi khi ngăn kéo mở và người dùng được ước tính. */
export function useEstimateVehicleTypes(enabled: boolean) {
  return useQuery<EstimateVehicleType[], ApiError>({
    queryKey: loadEstimateKeys.vehicleTypes(),
    queryFn: ({ signal }) => listEstimateVehicleTypes(signal),
    ...QUERY_TIMES.master,
    enabled,
    retry: retryTransient,
  });
}

/**
 * Ước tính xếp xe. Làm mới ước tính hiện hành của đơn (bản cũ thành SUPERSEDED). `showErrorToast: false`: ngăn kéo
 * map lỗi (422 thiếu dữ liệu, 409 loại xe ngừng dùng…) ngay tại chỗ bằng `estimateErrorMessage`.
 */
export const useCreateLoadEstimate = createMutation<CreateEstimateInput, LoadEstimate>(
  createLoadEstimate,
  { invalidate: [loadEstimateKeys.all], showErrorToast: false },
);
