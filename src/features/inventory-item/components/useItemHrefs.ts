"use client";

import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants";
import { useOptionalWorkspaceWarehouse } from "@/lib/workspace";

/**
 * Màn tồn kho theo SKU mở ở hai chỗ: Tổng quan tồn kho (mọi kho) và tab "Kho" (một kho). Link danh sách ↔ chi tiết
 * ở lại đúng chỗ đang đứng.
 */
export function useItemHrefs(): { list: string; detail: (id: string) => string } {
  const warehouse = useOptionalWorkspaceWarehouse();
  if (!warehouse) return ADMIN_ROUTES.inventoryItems;
  const { prefix } = warehouse;
  return {
    list: ADMIN_ROUTES.warehouseMap.page(prefix, WORKSPACE_PATHS.stock),
    detail: (id) => ADMIN_ROUTES.warehouseMap.page(prefix, WORKSPACE_PATHS.stockItem(id)),
  };
}
