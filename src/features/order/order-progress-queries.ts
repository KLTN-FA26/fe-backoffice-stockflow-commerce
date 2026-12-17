import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getOrderProgress } from "./order-progress-api";
import { orderKeys } from "./queries";

/** Dưới root `orders`: mọi mutation của đơn (invalidate `orderKeys.all`) làm mới luôn tiến độ. */
export const orderProgressKey = (orderId: string) =>
  [...orderKeys.all, "progress", orderId] as const;

/** Tiến độ đổi theo việc kho / xe nên dùng thời gian của dữ liệu theo dõi. */
export function useOrderProgress(orderId: string) {
  return useQuery({
    queryKey: orderProgressKey(orderId),
    queryFn: ({ signal }) => getOrderProgress(orderId, signal),
    ...QUERY_TIMES.tracking,
  });
}
