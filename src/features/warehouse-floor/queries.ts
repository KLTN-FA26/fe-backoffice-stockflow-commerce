import { useQuery } from "@tanstack/react-query";

import { WAREHOUSE_FLOOR_LIMITS } from "@/constants/warehouse-floor";

import { fetchWarehouseFloor } from "./api";

export const warehouseFloorKeys = {
  all: ["warehouse-floor"] as const,
  detail: (warehouseId: string) => [...warehouseFloorKeys.all, warehouseId] as const,
};

/** Polling 60 giây khi tab mở + refetch khi quay lại tab (issue #364); tab ẩn thì React Query tự dừng polling. */
export function useWarehouseFloor(warehouseId: string | null) {
  return useQuery({
    queryKey: warehouseFloorKeys.detail(warehouseId ?? ""),
    queryFn: ({ signal }) => fetchWarehouseFloor(warehouseId ?? "", signal),
    enabled: warehouseId !== null,
    refetchInterval: WAREHOUSE_FLOOR_LIMITS.pollMs,
    refetchOnWindowFocus: true,
    staleTime: WAREHOUSE_FLOOR_LIMITS.pollMs / 2,
  });
}
