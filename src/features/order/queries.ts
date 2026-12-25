/**
 * Order — query hooks (React Query).
 *
 * Uses createQueryKeys / createListQuery / createDetailQuery factories. Key con (history,
 * production-orders, credit-holds) nằm dưới `orderKeys.all` để mọi mutation đơn chỉ cần
 * invalidate `orderKeys.all`.
 */

import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";

import {
  getCreditPosition,
  listCreditHolds,
  listOrderProductionOrders,
  type ListCreditHoldParams,
} from "./action-api";
import { getOrder, listOrders, type ListOrderParams } from "./api";
import {
  getOrderRefund,
  listCancellationRequests,
  type ListCancellationRequestParams,
} from "./cancellation-request-api";
import {
  getLiveCreditOverdue,
  listContractCreditReviews,
  type ListContractCreditReviewParams,
} from "./contract-credit-review-api";
import { getDeliverySchedule } from "./delivery-batch-api";
import { listReleasableBatches, type ReleasableBatchStatus } from "./releasable-batch-api";
import { getOrderHistory } from "./history-api";
import { getOrderInstallmentsSummary } from "./installments-summary-api";
import { getReleaseWarnings } from "./release-api";
import { getChosenShippingWarehouseId } from "./shipping-warehouse-api";
import { isValidOrderCustomerId } from "./schemas";

import type { CancellationRequest, OrderRefundDto } from "./cancellation-request-schemas";
import type { ContractCreditReview } from "./contract-credit-review-schemas";
import type { CreditHold, Order, OrderHistoryEntry } from "./types";

/* ── Query keys ──────────────────────────────────────────────────────── */

const baseOrderKeys = createQueryKeys<ListOrderParams>(SHARED_QUERY_ROOTS.salesOrders);

export const orderKeys = {
  ...baseOrderKeys,
  /** Lịch sử một đơn — dưới root `orders` nên mọi mutation của đơn (invalidate `orderKeys.all`) làm mới luôn. */
  history: (id: string) => [...baseOrderKeys.all, "history", id] as const,
  productionOrders: (id: string) => [...baseOrderKeys.detail(id), "production-orders"] as const,
  creditHolds: (params?: ListCreditHoldParams) =>
    [...baseOrderKeys.all, "credit-holds", params] as const,
  /** Hợp đồng chờ Kế toán duyệt tín dụng trước khi gửi (15 BR-11) — dưới `orders`: mọi mutation hợp đồng làm mới. */
  contractCreditReviews: (params?: ListContractCreditReviewParams) =>
    [...baseOrderKeys.all, "contract-credit-reviews", params] as const,
  /** Quá hạn HÔM NAY của khách (báo cáo công nợ), cạnh số lúc gửi duyệt trên hàng chờ duyệt tín dụng (K3). */
  liveCreditOverdue: (customerId: string) =>
    [...baseOrderKeys.all, "live-credit-overdue", customerId] as const,
  /** Lịch giao của đơn (đợt giao) — dưới root `orders`: release xong (invalidate `orderKeys.all`) tự tải lại. */
  deliverySchedule: (id: string) => [...baseOrderKeys.all, "delivery-schedule", id] as const,
  /** Các đợt thanh toán của đơn (khối Thanh toán) — dưới `orders` nên mọi mutation đơn làm mới. */
  installmentsSummary: (id: string) => [...baseOrderKeys.all, "installments-summary", id] as const,
  /** Cảnh báo trước khi release một đơn — dưới `orders`: release xong (invalidate `orderKeys.all`) tự tải lại. */
  releaseWarnings: (id: string) => [...baseOrderKeys.all, "release-warnings", id] as const,
  /** Kho xuất Sale đã chọn cho đơn — dưới `orders` nên release xong tự tải lại. */
  shippingWarehouse: (id: string) => [...baseOrderKeys.all, "shipping-warehouse", id] as const,
  /** Yêu cầu huỷ của khách (hàng đợi + thẻ trên chi tiết đơn) — dưới `orders`: duyệt / từ chối tự làm mới cả hai. */
  cancellationRequests: (params?: ListCancellationRequestParams) =>
    [...baseOrderKeys.all, "cancellation-requests", params] as const,
  /** Kết quả tất toán tiền sau huỷ của một đơn (`GET /refunds/orders/{id}`). */
  orderRefund: (id: string) => [...baseOrderKeys.all, "refund", id] as const,
  // Dưới `orderKeys.all`: thao tác đơn (duyệt / từ chối / huỷ) đổi dư nợ → tự tải lại
  creditPosition: (customerId: string) =>
    [...baseOrderKeys.all, "credit-position", customerId] as const,
  /** Đợt giao đủ hàng chờ xuất kho (L7) — dưới `orders`: xuất kho xong (invalidate `orderKeys.all`) tự tải lại. */
  releasableBatches: (status?: string) =>
    [...baseOrderKeys.all, "releasable-batches", status] as const,
};

/**
 * What a change of an order moves on its own page: the order, and its installments, which the payment feature keeps under
 * a root of its own.
 */
export const ORDER_CHANGE_INVALIDATIONS = [orderKeys.all, QUERY_ROOTS.paymentInstallments] as const;

/**
 * Chỉ retry lỗi tạm thời (mạng / 5xx), tối đa 2 lần. KHÔNG retry lỗi sai hợp đồng (ZodError
 * khi parse response) — lặp lại y hệt, retry chỉ làm người dùng chờ thêm mới thấy lỗi.
 */
function retryTransient(failureCount: number, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.isClientError) return false;
  return failureCount < 2;
}

/* ── List hooks ──────────────────────────────────────────────────────── */

export const useOrders = createListQuery<Order, ListOrderParams>(orderKeys, listOrders, {
  retry: retryTransient,
});

export const useContractCreditReviews = createListQuery<
  ContractCreditReview,
  ListContractCreditReviewParams
>({ ...orderKeys, list: orderKeys.contractCreditReviews }, listContractCreditReviews);

/** Quá hạn tính hôm nay của một khách; chỉ gọi khi người xem đọc được báo cáo công nợ. */
export function useLiveCreditOverdue(customerId: string, enabled: boolean) {
  return useQuery({
    queryKey: orderKeys.liveCreditOverdue(customerId),
    queryFn: ({ signal }) => getLiveCreditOverdue(customerId, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

export const useCreditHolds = createListQuery<CreditHold, ListCreditHoldParams>(
  { ...orderKeys, list: orderKeys.creditHolds },
  listCreditHolds,
  { retry: retryTransient },
);

/**
 * Yêu cầu huỷ của khách (`GET /orders/cancellation-requests`, cần `sales-order-cancellations:READ`): hàng đợi
 * (`status: "PENDING"`) và thẻ trên chi tiết đơn (`orderId`). Chỉ gọi khi `enabled`.
 */
export const useCancellationRequests = createListQuery<
  CancellationRequest,
  ListCancellationRequestParams
>({ ...orderKeys, list: orderKeys.cancellationRequests }, listCancellationRequests, {
  retry: retryTransient,
});

/* ── Detail hooks ────────────────────────────────────────────────────── */

export const useOrder = createDetailQuery<Order>(orderKeys, getOrder, { retry: retryTransient });

/**
 * Lịch sử đơn (cần `sales-orders:READ`): chỉ gọi khi `enabled`. Mutation của đơn invalidate
 * `orderKeys.all` nên lịch sử (có thêm một mục quyết định / đổi trạng thái) tự tải lại.
 */
export function useOrderHistory(id: string, options: { enabled?: boolean } = {}) {
  return useQuery<OrderHistoryEntry[], ApiError>({
    queryKey: orderKeys.history(id),
    queryFn: ({ signal }) => getOrderHistory(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options.enabled ?? true,
    retry: retryTransient,
  });
}

/** LSX của đơn (`production-schemas.ts`). Lỗi 4xx (403 thiếu quyền…) không retry. */
export function useOrderProductionOrders(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: orderKeys.productionOrders(id),
    queryFn: ({ signal }) => listOrderProductionOrders(id, signal),
    enabled: !!id && (options.enabled ?? true),
    retry: retryTransient,
  });
}

/**
 * Công nợ HIỆN TẠI của một khách — chỉ gọi khi màn cần (dialog quyết định đang mở), KHÔNG theo
 * từng dòng hàng đợi. Không gọi khi thiếu quyền / id không phải UUID. Cache theo khách.
 */
export function useCreditPosition(customerId: string | null, options: { enabled?: boolean } = {}) {
  const id = customerId ?? "";
  return useQuery({
    queryKey: orderKeys.creditPosition(id),
    queryFn: ({ signal }) => getCreditPosition(id, signal),
    enabled: (options.enabled ?? true) && isValidOrderCustomerId(id),
    retry: retryTransient,
  });
}

/**
 * Lịch giao của đơn (`GET /orders/{id}/delivery-batches`, cần `sales-order-delivery-batches:READ`): chỉ gọi khi `enabled` — ô chọn
 * đợt giao của hộp thoại release. Đơn không có lịch giao trả `batches` rỗng.
 */
export function useDeliverySchedule(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: orderKeys.deliverySchedule(id),
    queryFn: ({ signal }) => getDeliverySchedule(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options.enabled ?? true,
    retry: retryTransient,
  });
}

/** Các đợt thanh toán của đơn — chỉ gọi khi có `payment-installments:READ`. 404 (đơn chưa có hợp đồng ký) không retry. */
export function useOrderInstallmentsSummary(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: orderKeys.installmentsSummary(id),
    queryFn: ({ signal }) => getOrderInstallmentsSummary(id, signal),
    ...QUERY_TIMES.detail,
    enabled: !!id && (options.enabled ?? true),
    retry: retryTransient,
  });
}

/** Kho xuất Sale đã chọn (`chosenWarehouseId`, null nếu chưa chọn) — gọi khi có `sales-order-shipping-warehouses:READ`. */
export function useChosenShippingWarehouse(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: orderKeys.shippingWarehouse(id),
    queryFn: ({ signal }) => getChosenShippingWarehouseId(id, signal),
    ...QUERY_TIMES.detail,
    enabled: !!id && (options.enabled ?? true),
    retry: retryTransient,
  });
}

/**
 * Cảnh báo của hộp thoại release (`GET /orders/{id}/release-warnings`, cùng quyền với release): khách có đợt thanh toán
 * quá hạn. Chỉ cảnh báo — lỗi tải thì không hiện gì (release vẫn đi tiếp), không retry lỗi 4xx.
 */
export function useReleaseWarnings(id: string) {
  return useQuery({
    queryKey: orderKeys.releaseWarnings(id),
    queryFn: ({ signal }) => getReleaseWarnings(id, signal),
    enabled: !!id,
    // Công nợ đổi theo từng phiếu thu: mỗi lần mở hộp thoại lấy lại, không dùng bản cũ
    staleTime: 0,
    retry: retryTransient,
  });
}

/**
 * Kết quả tất toán sau huỷ của đơn (`GET /refunds/orders/{id}`, cần `payment-refunds:READ`): đã thu / phí / phải hoàn /
 * phí còn thiếu. Chỉ gọi khi `enabled` (đơn đã huỷ + có quyền).
 */
export function useOrderRefund(id: string, options: { enabled?: boolean } = {}) {
  return useQuery<OrderRefundDto, ApiError>({
    queryKey: orderKeys.orderRefund(id),
    queryFn: ({ signal }) => getOrderRefund(id, signal),
    ...QUERY_TIMES.detail,
    enabled: !!id && (options.enabled ?? true),
    retry: retryTransient,
  });
}

/** Đợt giao đủ hàng, chờ xuất kho (soát luồng L7) — chỉ gọi khi có `sales-order-releases:UPDATE`. */
export function useReleasableBatches(
  status: ReleasableBatchStatus,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: orderKeys.releasableBatches(status),
    queryFn: ({ signal }) => listReleasableBatches(status, signal),
    ...QUERY_TIMES.list,
    enabled: options.enabled ?? true,
    retry: retryTransient,
  });
}
