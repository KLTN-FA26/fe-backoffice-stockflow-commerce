import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { getDriver, getDriverChanges, listDriverCandidates, listDrivers } from "./api";

import type { ListDriverParams } from "./api";
import type { Driver } from "./types";

/** Khoá gốc `fulfillment-drivers`: danh sách, chi tiết, nhật ký và tài khoản có thể gắn đều nằm dưới `all`. */
export const driverKeys = {
  ...createQueryKeys<ListDriverParams>(SHARED_QUERY_ROOTS.drivers),
  changes: (id: string) => [SHARED_QUERY_ROOTS.drivers, "changes", id] as const,
  candidates: (warehouseId: string) =>
    [SHARED_QUERY_ROOTS.drivers, "candidates", warehouseId] as const,
};

export const useDrivers = createListQuery<Driver, ListDriverParams>(driverKeys, listDrivers);

export const useDriver = createDetailQuery<Driver>(driverKeys, getDriver);

/** Nhật ký hồ sơ tài xế, mới nhất trước. */
export function useDriverChanges(driverId: string | undefined) {
  return useQuery({
    queryKey: driverKeys.changes(driverId ?? ""),
    queryFn: ({ signal }) => getDriverChanges(driverId ?? "", signal),
    enabled: Boolean(driverId),
    ...QUERY_TIMES.detail,
  });
}

/** Tài khoản Tài xế của kho chưa có hồ sơ — chỉ gọi khi đã chọn kho. */
export function useDriverCandidates(warehouseId: string | undefined) {
  return useQuery({
    queryKey: driverKeys.candidates(warehouseId ?? ""),
    queryFn: ({ signal }) => listDriverCandidates(warehouseId ?? "", signal),
    enabled: Boolean(warehouseId),
    ...QUERY_TIMES.list,
  });
}
