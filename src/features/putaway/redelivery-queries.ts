import { useQuery } from "@tanstack/react-query";

import { PUTAWAY_QUERY_KEYS } from "@/constants";

import { getHeldOrders, getTripBinOptions } from "./redelivery-api";

import type { CartonBinOptions, HeldOrder } from "./types";

/**
 * Khoá nằm dưới gốc chuyến (`putaway-trips`): mọi thao tác chuyến (quét, đi, đặt, đổi ô kệ) invalidate `tripKeys.all`
 * nên danh sách đơn tạm giữ và sức chứa ô kệ luôn đọc lại sau mỗi lần ghi.
 */
export const redeliveryKeys = {
  heldOrders: (warehouseId: string, tripId?: string) =>
    [PUTAWAY_QUERY_KEYS.trips, "held-orders", warehouseId, tripId ?? null] as const,
  binOptions: (tripId: string) => [PUTAWAY_QUERY_KEYS.trips, "bin-options", tripId] as const,
};

/** Đơn tạm giữ có thùng chờ cất ở kho — đổi theo thao tác của người khác, luôn đọc mới. */
export function useHeldOrders(warehouseId: string, tripId?: string, enabled = true) {
  return useQuery<HeldOrder[]>({
    queryKey: redeliveryKeys.heldOrders(warehouseId, tripId),
    queryFn: ({ signal }) => getHeldOrders({ warehouseId, tripId }, signal),
    staleTime: 0,
    enabled,
  });
}

/** Sức chứa ô kệ đổi theo mỗi lần cất / giữ chỗ — luôn đọc mới; BE vẫn kiểm lại lúc cất. */
export function useTripBinOptions(tripId: string, enabled = true) {
  return useQuery<CartonBinOptions[]>({
    queryKey: redeliveryKeys.binOptions(tripId),
    queryFn: ({ signal }) => getTripBinOptions(tripId, signal),
    staleTime: 0,
    enabled,
  });
}
