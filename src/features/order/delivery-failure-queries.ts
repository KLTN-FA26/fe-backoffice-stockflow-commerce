/**
 * Lô hàng hoàn về — query hooks + key (WF-05 GH-1 / BO-01). Key nằm dưới `orderKeys.all`: mọi thao tác đơn (huỷ phần
 * chưa giao, đóng phần thất lạc…) invalidate `orderKeys.all` nên danh sách và khối trên chi tiết đơn tự tải lại.
 */

import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  countDeliveryFailures,
  listDeliveryFailures,
  listOrderDeliveryFailures,
  listRedeliveryRefundsOwed,
} from "./delivery-failure-api";
import { orderKeys } from "./queries";
import { listRedeliveryFeeSuggestions } from "./redelivery-api";

import type { ListDeliveryFailureParams } from "./delivery-failure-api";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { RedeliveryFeeSuggestion } from "./redelivery-schemas";

export const deliveryFailureKeys = {
  all: [...orderKeys.all, "delivery-failures"] as const,
  list: (params: ListDeliveryFailureParams) =>
    [...deliveryFailureKeys.all, "list", params] as const,
  ofOrder: (orderId: string) => [...deliveryFailureKeys.all, "order", orderId] as const,
  count: (params: ListDeliveryFailureParams) =>
    [...deliveryFailureKeys.all, "count", params] as const,
  refundsOwed: (limit: number) =>
    [...orderKeys.all, "delivery-failures", "refunds-owed", limit] as const,
  feeSuggestionsAll: [...orderKeys.all, "delivery-failures", "fee-suggestions"] as const,
  feeSuggestions: (orderId: string, caseId: string) =>
    [...deliveryFailureKeys.feeSuggestionsAll, orderId, caseId] as const,
};

/** Chỉ retry lỗi tạm thời (mạng / 5xx); 4xx và lỗi parse không retry. */
function retryTransient(failureCount: number, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.isClientError) return false;
  return failureCount < 2;
}

/** Lịch sử lô hàng hoàn về (`GET /orders/delivery-failures`, cần `sales-orders:READ`). */
export function useDeliveryFailures(
  params: ListDeliveryFailureParams,
  options: { enabled?: boolean } = {},
) {
  return useQuery<DeliveryFailureCase[], ApiError>({
    queryKey: deliveryFailureKeys.list(params),
    queryFn: ({ signal }) => listDeliveryFailures(params, signal),
    ...QUERY_TIMES.detail,
    enabled: options.enabled ?? true,
    retry: retryTransient,
  });
}

/** Tổng số hồ sơ khớp bộ lọc (Q-7) — chỉ gọi khi danh sách chạm trần `limit`. */
export function useDeliveryFailureCount(params: ListDeliveryFailureParams, enabled: boolean) {
  return useQuery<number, ApiError>({
    queryKey: deliveryFailureKeys.count(params),
    queryFn: ({ signal }) => countDeliveryFailures(params, signal),
    ...QUERY_TIMES.detail,
    enabled,
    retry: retryTransient,
  });
}

/** Hồ sơ hàng hoàn về của một đơn — khối "Lô hàng hoàn về" trên chi tiết đơn. */
export function useOrderDeliveryFailures(orderId: string, options: { enabled?: boolean } = {}) {
  return useQuery<DeliveryFailureCase[], ApiError>({
    queryKey: deliveryFailureKeys.ofOrder(orderId),
    queryFn: ({ signal }) => listOrderDeliveryFailures(orderId, signal),
    ...QUERY_TIMES.detail,
    enabled: !!orderId && (options.enabled ?? true),
    retry: retryTransient,
  });
}

/** Lịch sử gợi ý phí giao lại của một ca (`sales-orders:READ`), mới nhất trước — trong hộp thoại giao lại. */
export function useRedeliveryFeeSuggestions(orderId: string, caseId: string, enabled: boolean) {
  return useQuery<RedeliveryFeeSuggestion[], ApiError>({
    queryKey: deliveryFailureKeys.feeSuggestions(orderId, caseId),
    queryFn: ({ signal }) => listRedeliveryFeeSuggestions(orderId, caseId, signal),
    ...QUERY_TIMES.detail,
    enabled,
    retry: retryTransient,
  });
}

/** Ca có phí giao lại phải hoàn tay (§2.L) — màn Kế toán, chỉ đọc. */
export function useRedeliveryRefundsOwed(limit: number) {
  return useQuery<DeliveryFailureCase[], ApiError>({
    queryKey: deliveryFailureKeys.refundsOwed(limit),
    queryFn: ({ signal }) => listRedeliveryRefundsOwed({ limit }, signal),
    ...QUERY_TIMES.detail,
    retry: retryTransient,
  });
}
