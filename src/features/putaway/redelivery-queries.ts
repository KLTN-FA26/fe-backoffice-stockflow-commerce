import { useQuery } from "@tanstack/react-query";

import { PUTAWAY_QUERY_KEYS } from "@/constants";

import { getTripBinOptions } from "./redelivery-api";

import type { CartonBinOptions } from "./types";

/**
 * Khoá nằm dưới gốc chuyến (`putaway-trips`): mọi thao tác chuyến (quét, đi, đặt, đổi ô kệ) invalidate `tripKeys.all`
 * nên danh sách đơn tạm giữ và sức chứa ô kệ luôn đọc lại sau mỗi lần ghi.
 */
export const redeliveryKeys = {
  binOptions: (tripId: string) => [PUTAWAY_QUERY_KEYS.trips, "bin-options", tripId] as const,
};

export function useTripBinOptions(tripId: string, enabled = true) {
  return useQuery<CartonBinOptions[]>({
    queryKey: redeliveryKeys.binOptions(tripId),
    queryFn: ({ signal }) => getTripBinOptions(tripId, signal),
    staleTime: 0,
    enabled,
  });
}
