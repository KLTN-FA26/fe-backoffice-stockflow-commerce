import { useQuery } from "@tanstack/react-query";

import { BIN_PACKING_QUERY_KEYS, SHARED_QUERY_ROOTS } from "@/constants";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getWarehouseLayout, listWarehouses } from "./api";
import {
  getBinPacking,
  getLocationSummary,
  getShelfPacking,
  getWarehousePacking,
  listLocationCartonPage,
} from "./api-cartons";
import { hasStockAt, listShelfStock, listWarehouseStock } from "./api-draft";

import type { BinPacking } from "@/lib/domain/bin-packing";
import type { ListWarehouseParams } from "./api";
import type { Warehouse } from "./types";

/** Khoá gốc `warehouse-warehouses` = mã resource BE: tạo kho làm mới danh sách qua `all`. */
export const warehouseKeys = createQueryKeys<ListWarehouseParams>("warehouse-warehouses");

/** Bản đồ theo kho — mọi thao tác sửa bản đồ làm mới đúng kho đó. */
export const warehouseLayoutKeys = {
  all: ["warehouse-map", "layout"] as const,
  of: (warehouseId: string) => [...warehouseLayoutKeys.all, warehouseId] as const,
};

export const useWarehouses = createListQuery<Warehouse, ListWarehouseParams>(
  warehouseKeys,
  listWarehouses,
);

export function useWarehouseLayout(warehouseId: string | null, enabled = true) {
  return useQuery({
    queryKey: warehouseLayoutKeys.of(warehouseId ?? ""),
    queryFn: ({ signal }) => getWarehouseLayout(warehouseId ?? "", signal),
    enabled: enabled && Boolean(warehouseId),
    ...QUERY_TIMES.detail,
  });
}

/** Tồn theo vị trí của kệ / khu vực đang chọn — chặn dời / ngừng vị trí còn hàng (BR-04, C22). */
export const placeStockKeys = {
  all: ["warehouse-map", "place-stock"] as const,
  of: (warehouseId: string, locationCode: string, exact: boolean) =>
    [...placeStockKeys.all, warehouseId, locationCode, exact] as const,
};

export function usePlaceHasStock(
  input: { warehouseId: string; locationCode: string; exact: boolean } | null,
) {
  return useQuery({
    queryKey: placeStockKeys.of(
      input?.warehouseId ?? "",
      input?.locationCode ?? "",
      input?.exact ?? false,
    ),
    queryFn: ({ signal }) => (input ? hasStockAt(input, signal) : Promise.resolve(false)),
    enabled: input !== null,
    ...QUERY_TIMES.detail,
  });
}

/** Hàng trên kệ đang chọn ở 3D — chỉ đọc, cùng nguồn tồn theo vị trí (BR-05). */
export const shelfStockKeys = {
  all: ["warehouse-map", "shelf-stock"] as const,
  of: (warehouseId: string, locationCode: string) =>
    [...shelfStockKeys.all, warehouseId, locationCode] as const,
};

export function useShelfStock(input: { warehouseId: string; locationCode: string } | null) {
  return useQuery({
    queryKey: shelfStockKeys.of(input?.warehouseId ?? "", input?.locationCode ?? ""),
    queryFn: ({ signal }) => (input ? listShelfStock(input, signal) : Promise.resolve([])),
    enabled: input !== null,
    ...QUERY_TIMES.detail,
  });
}

/** Tồn cả kho cho toàn cảnh 3D (thùng ở mọi bin có hàng) — chỉ đọc, nguồn tồn theo vị trí (BR-05). */
export const warehouseStockKeys = {
  all: ["warehouse-map", "warehouse-stock"] as const,
  of: (warehouseId: string) => [...warehouseStockKeys.all, warehouseId] as const,
};

/** `enabled` false khi người xem không đọc được tồn của kho (thiếu quyền / không được gán) — tránh 403 vô ích. */
export function useWarehouseStock(warehouse: { id: string; prefix: string }, enabled = true) {
  return useQuery({
    queryKey: warehouseStockKeys.of(warehouse.id),
    queryFn: ({ signal }) =>
      listWarehouseStock({ warehouseId: warehouse.id, prefix: warehouse.prefix }, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** Theo mã vị trí — cảnh 3D tra thùng của từng ô. */
function byLocation(bins: readonly BinPacking[]): Map<string, BinPacking> {
  return new Map(bins.map((bin) => [bin.locationCode, bin]));
}

/**
 * Thùng thật của cả kho cho toàn cảnh 3D (owner 2026-12-05) — một request; `enabled` false khi thiếu quyền đọc thùng.
 * Khoá nằm dưới root tồn dùng chung (`SHARED_QUERY_ROOTS.inventoryStock`): cất, lấy, trả lại, kiểm kê, cách ly đều
 * invalidate root đó, nên bản đồ vẽ lại thùng ngay sau khi tồn đổi mà các feature đó không phải biết bản đồ.
 */
export const warehousePackingKeys = {
  all: [SHARED_QUERY_ROOTS.inventoryStock, BIN_PACKING_QUERY_KEYS.warehouse] as const,
  of: (warehouseId: string) => [...warehousePackingKeys.all, warehouseId] as const,
};

export function useWarehousePacking(warehouseId: string, enabled: boolean) {
  return useQuery({
    queryKey: warehousePackingKeys.of(warehouseId),
    queryFn: ({ signal }) => getWarehousePacking(warehouseId, signal),
    select: byLocation,
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** Thùng thật của một kệ khi xem riêng kệ đó — một request cho cả kệ (thay một request mỗi ô). */
export const shelfPackingKeys = {
  all: [SHARED_QUERY_ROOTS.inventoryStock, BIN_PACKING_QUERY_KEYS.shelf] as const,
  of: (warehouseId: string, shelfCode: string) =>
    [...shelfPackingKeys.all, warehouseId, shelfCode] as const,
};

export function useShelfPacking(warehouseId: string, shelfCode: string | null, enabled: boolean) {
  return useQuery({
    queryKey: shelfPackingKeys.of(warehouseId, shelfCode ?? ""),
    queryFn: ({ signal }) => getShelfPacking(warehouseId, shelfCode ?? "", signal),
    select: byLocation,
    enabled: enabled && shelfCode !== null,
    ...QUERY_TIMES.detail,
  });
}

/** Một vị trí đang chứa gì (panel chi tiết của danh sách vị trí) — theo SKU, lô, trạng thái tồn. */
export const locationSummaryKeys = createQueryKeys("warehouse-map-location-summary");

export function useLocationSummary(locationCode: string, enabled: boolean) {
  return useQuery({
    queryKey: locationSummaryKeys.detail(locationCode),
    queryFn: ({ signal }) => getLocationSummary(locationCode, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** Thùng (LPN) của một vị trí kèm tổng số — trang đầu, sắp theo LPN. */
export const locationCartonPageKeys = createQueryKeys("warehouse-map-location-cartons");

export function useLocationCartons(locationCode: string, enabled: boolean) {
  return useQuery({
    queryKey: locationCartonPageKeys.detail(locationCode),
    queryFn: ({ signal }) => listLocationCartonPage(locationCode, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** Xếp thử một ô kệ (khung 3D trang chi tiết vị trí) — chỉ gọi khi hộp thoại mở, tính lại mỗi lần mở. */
export const binPackingKeys = createQueryKeys(BIN_PACKING_QUERY_KEYS.bin);

export function useBinPacking(locationCode: string, enabled: boolean) {
  return useQuery({
    queryKey: binPackingKeys.detail(locationCode),
    queryFn: ({ signal }) => getBinPacking(locationCode, signal),
    enabled,
    staleTime: 0,
  });
}
