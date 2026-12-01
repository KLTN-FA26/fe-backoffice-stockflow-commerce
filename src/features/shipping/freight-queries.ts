/**
 * Shipping — ngân sách chuyến (F3). Khoá nằm dưới root `freight-overruns` (`SHARED_QUERY_ROOTS`): duyệt / từ chối ở hàng
 * chờ của Quản lý kinh doanh hay gửi / rút yêu cầu ở đây làm mới cả hai màn.
 */

import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getLoadFreightBudget } from "./freight-api";

export const freightKeys = {
  all: [SHARED_QUERY_ROOTS.freightOverruns] as const,
  loadBudget: (loadId: string) => [...freightKeys.all, "load-budget", loadId] as const,
};

/** Ngân sách chuyến khi hộp đặt xe mở; lỗi không chặn đặt xe (BE kiểm lại khi đặt). */
export function useLoadFreightBudget(loadId: string, enabled = true) {
  return useQuery({
    queryKey: freightKeys.loadBudget(loadId),
    queryFn: ({ signal }) => getLoadFreightBudget(loadId, signal),
    enabled: enabled && loadId !== "",
    staleTime: QUERY_TIMES.tracking.staleTime,
    retry: false,
  });
}
