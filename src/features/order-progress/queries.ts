/** Tiến độ đơn của khách — query key + hook (React Query). */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { getProductionProgress, getSampleMediaLink } from "./api";

import type { ProductionProgressPage, ProductionProgressParams } from "./types";

export const orderProgressKeys = {
  all: ["production-progress"] as const,
  list: (params: ProductionProgressParams) => [...orderProgressKeys.all, "list", params] as const,
  sampleMediaLink: (productionOrderId: string, roundId: string, mediaId: string) =>
    [...orderProgressKeys.all, "sample-media", productionOrderId, roundId, mediaId] as const,
};

/** Chỉ retry lỗi tạm thời (mạng / 5xx); 4xx (thiếu quyền, `view` lạ) lặp lại y hệt. */
function retryTransient(failureCount: number, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.isClientError) return false;
  return failureCount < 2;
}

/**
 * Trang tiến độ theo bộ lọc. `enabled` do màn quyết: cần `production-schedule:READ` và đã biết giá trị "Khách tôi phụ
 * trách" (mặc định theo hồ sơ công việc) — chưa biết thì chưa gọi, tránh một lần gọi với mặc định sai.
 */
export function useProductionProgress(params: ProductionProgressParams, enabled: boolean) {
  return useQuery<ProductionProgressPage, ApiError>({
    queryKey: orderProgressKeys.list(params),
    queryFn: ({ signal }) => getProductionProgress(params, signal),
    ...QUERY_TIMES.list,
    placeholderData: keepPreviousData,
    enabled,
    retry: retryTransient,
  });
}

/**
 * Link xem một ảnh mẫu (sống vài phút): coi là cũ 30 giây trước khi hết hạn, không biết hạn thì sau 4 phút. `enabled`
 * do ngăn quyết — chỉ khi đang mở và người xem có `production-orders:READ` (không thì không gọi: BE trả 403).
 */
export function useSampleMediaLink(
  input: { productionOrderId: string; roundId: string; mediaId: string },
  enabled: boolean,
) {
  return useQuery({
    queryKey: orderProgressKeys.sampleMediaLink(
      input.productionOrderId,
      input.roundId,
      input.mediaId,
    ),
    queryFn: ({ signal }) => getSampleMediaLink(input, signal),
    enabled,
    retry: retryTransient,
    staleTime: (query) => {
      const expires = query.state.data?.expiresAt ? Date.parse(query.state.data.expiresAt) : NaN;
      return Number.isFinite(expires) ? Math.max(0, expires - Date.now() - 30_000) : 4 * 60_000;
    },
  });
}
