import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { getFleet, getVehicle, getVehicleChanges, listVehicles } from "./api";

import type { ListVehicleParams } from "./api";
import type { Vehicle } from "./types";

/** Khoá gốc `fulfillment-vehicles`: danh sách, chi tiết, số xe theo kho và nhật ký đều nằm dưới `all`. */
export const vehicleKeys = {
  ...createQueryKeys<ListVehicleParams>(SHARED_QUERY_ROOTS.vehicles),
  fleet: (warehouseId?: string) =>
    [SHARED_QUERY_ROOTS.vehicles, "fleet", warehouseId ?? null] as const,
  changes: (id: string) => [SHARED_QUERY_ROOTS.vehicles, "changes", id] as const,
};

export const useVehicles = createListQuery<Vehicle, ListVehicleParams>(vehicleKeys, listVehicles);

export const useVehicle = createDetailQuery<Vehicle>(vehicleKeys, getVehicle);

/** Số xe theo kho × loại × trạng thái ("kho nào có xe nào"); `warehouseId` trống = mọi kho người dùng thấy. */
export function useVehicleFleet(warehouseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: vehicleKeys.fleet(warehouseId),
    queryFn: ({ signal }) => getFleet(warehouseId, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

/** Nhật ký sửa của một xe (BR-48), mới nhất trước. */
export function useVehicleChanges(vehicleId: string | undefined) {
  return useQuery({
    queryKey: vehicleKeys.changes(vehicleId ?? ""),
    queryFn: ({ signal }) => getVehicleChanges(vehicleId ?? "", signal),
    enabled: Boolean(vehicleId),
    ...QUERY_TIMES.detail,
  });
}
