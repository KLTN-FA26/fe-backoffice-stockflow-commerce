/** Tiến độ đơn của khách — query key + hook (React Query). */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { getProductionProgress } from "./api";

import type { ProductionProgressPage, ProductionProgressParams } from "./types";

export const orderProgressKeys = {
  all: ["production-progress"] as const,
  list: (params: ProductionProgressParams) => [...orderProgressKeys.all, "list", params] as const,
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
