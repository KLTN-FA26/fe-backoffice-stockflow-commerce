import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getSalesReview, listSalesReviews } from "./sales-api";

import type { RoundListParams } from "./api";

/** Hàng đợi Sale. `all` để invalidate cả danh sách lẫn chi tiết sau khi chuyển / trả lại. */
export const salesRoundKeys = {
  all: ["design-sales-reviews"] as const,
  lists: () => [...salesRoundKeys.all, "list"] as const,
  list: (params: RoundListParams) => [...salesRoundKeys.lists(), params] as const,
  details: () => [...salesRoundKeys.all, "detail"] as const,
  detail: (id: string) => [...salesRoundKeys.details(), id] as const,
};

export function useSalesReviews(params: RoundListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: salesRoundKeys.list(params),
    queryFn: ({ signal }) => listSalesReviews(params, signal),
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}

export function useSalesReview(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: salesRoundKeys.detail(id),
    queryFn: ({ signal }) => getSalesReview(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options?.enabled !== false,
  });
}
