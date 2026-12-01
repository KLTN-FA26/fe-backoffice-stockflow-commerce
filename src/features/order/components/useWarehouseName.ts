"use client";

import { useWarehouseOptions } from "@/lib/references/warehouse-options";

/**
 * Tên hiển thị của một kho theo id (danh mục kho đang dùng, `lib/references`): "Tên (mã)", hoặc null khi chưa có id /
 * danh mục chưa tải / không đọc được. `plan.warehouseId` chỉ có id (D58 §2.F) — tên lấy từ danh mục.
 */
export function useWarehouseName(warehouseId: string | null): string | null {
  const warehouses = useWarehouseOptions(warehouseId !== null);
  const found = warehouseId
    ? warehouses.data?.find((warehouse) => warehouse.warehouseId === warehouseId)
    : undefined;
  if (!found) return null;
  return found.code ? `${found.name} (${found.code})` : found.name;
}
