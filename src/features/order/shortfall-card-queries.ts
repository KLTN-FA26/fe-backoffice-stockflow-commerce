/**
 * Thẻ "Giao thiếu N thùng" — query + mutation hooks. Key nằm dưới `orderKeys.all`: thực hiện / huỷ bớt đổi dòng đơn, đợt
 * giao và đợt thanh toán của đơn nên invalidate cả đơn; ô đếm việc Sale và hàng giữ / task lấy hàng (giao bù) cũng đổi.
 */

import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS, SHORTFALL_LABELS } from "@/constants";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";
import { RESERVATION_CHANGE_INVALIDATIONS } from "@/lib/api/shared-query-keys";

import { orderKeys } from "./queries";
import {
  executeShortfallCard,
  listOrderShortfallCards,
  listShortfallCards,
  reverseReduction,
} from "./shortfall-card-api";

import type {
  ExecuteShortfallCardInput,
  ListShortfallCardParams,
  ReverseReductionInput,
} from "./shortfall-card-api";
import type { ShortfallCard } from "./shortfall-card-schemas";

export const shortfallCardKeys = {
  all: [...orderKeys.all, "shortfall-cards"] as const,
  list: (params: ListShortfallCardParams) => [...shortfallCardKeys.all, "list", params] as const,
  ofOrder: (orderId: string) => [...shortfallCardKeys.all, "order", orderId] as const,
};

/** Chỉ retry lỗi tạm thời (mạng / 5xx). */
function retryTransient(failureCount: number, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.isClientError) return false;
  return failureCount < 2;
}

export function useOrderShortfallCards(orderId: string, options: { enabled?: boolean } = {}) {
  return useQuery<ShortfallCard[], ApiError>({
    queryKey: shortfallCardKeys.ofOrder(orderId),
    queryFn: ({ signal }) => listOrderShortfallCards(orderId, signal),
    ...QUERY_TIMES.detail,
    enabled: !!orderId && (options.enabled ?? true),
    retry: retryTransient,
  });
}

export function useShortfallCards(params: ListShortfallCardParams, enabled = true) {
  return useQuery<ShortfallCard[], ApiError>({
    queryKey: shortfallCardKeys.list(params),
    queryFn: ({ signal }) => listShortfallCards(params, signal),
    ...QUERY_TIMES.detail,
    enabled,
    retry: retryTransient,
  });
}

const SHORTFALL_INVALIDATIONS = [
  orderKeys.all,
  [DASHBOARD_QUERY_KEYS.count],
  ...RESERVATION_CHANGE_INVALIDATIONS,
  [SHARED_QUERY_ROOTS.fulfillmentTasks],
] as const;

export const useExecuteShortfallCard = createMutation<ExecuteShortfallCardInput, ShortfallCard>(
  executeShortfallCard,
  {
    invalidate: [...SHORTFALL_INVALIDATIONS],
    successMessage: SHORTFALL_LABELS.execute.success,
    showErrorToast: false,
  },
);

export const useReverseReduction = createMutation<ReverseReductionInput, void>(reverseReduction, {
  invalidate: [...SHORTFALL_INVALIDATIONS],
  successMessage: SHORTFALL_LABELS.reversal.success,
  showErrorToast: false,
});
