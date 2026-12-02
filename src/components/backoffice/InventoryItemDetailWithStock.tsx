"use client";

import { useState } from "react";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { INVENTORY_OVERVIEW_PERMISSIONS, INVENTORY_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { useOptionalWorkspaceWarehouse } from "@/lib/workspace";
import { SkuMovementsSection, SkuStockSections } from "@/features/inventory";
import { InventoryItemDetail } from "@/features/inventory-item/components/detail/InventoryItemDetail";

import type { ItemTab } from "@/features/inventory-item/components/detail/InventoryItemDetail";

/**
 * Lớp ghép chi tiết tồn kho theo SKU: `inventory-item` không import `inventory` (feature-architecture.md), nên đây đưa
 * các mục tồn vào trang dưới dạng tab. Một màn, hai chỗ: Tổng quan tồn kho (mọi kho trong phạm vi) và tab "Kho" (chỉ
 * kho của tab — đọc từ context của tab). Tab không có quyền xem thì không có (backoffice-erp-ui B12).
 */
export function InventoryItemDetailWithStock({ id }: { id: string }) {
  const prefix = useOptionalWorkspaceWarehouse()?.prefix;
  const can = usePermissionChecker();
  // Kho chọn ở tab "Tồn theo kho" vẫn lọc tab "Giữ chỗ" — giữ ở đây vì hai mục giờ ở hai tab
  const [warehouseCode, setWarehouseCode] = useState<string | null>(prefix ?? null);
  const warehouse = { code: warehouseCode, set: setWarehouseCode };
  const L = INVENTORY_LABELS;

  return (
    <InventoryItemDetail
      id={id}
      stockSlot={(sku) => {
        const tabs: (ItemTab | false)[] = [
          can(INVENTORY_OVERVIEW_PERMISSIONS.stockRead) && {
            value: "stock",
            label: L.stockLevelsTitle,
            content: (
              <SkuStockSections
                key={sku}
                sku={sku}
                fixedWarehouse={prefix}
                part="stock"
                warehouse={warehouse}
              />
            ),
          },
          can(INVENTORY_OVERVIEW_PERMISSIONS.reservationRead) && {
            value: "reservations",
            label: L.reservationsTitle,
            content: (
              <SkuStockSections
                key={sku}
                sku={sku}
                fixedWarehouse={prefix}
                part="reservations"
                warehouse={warehouse}
              />
            ),
          },
          can(INVENTORY_PERMISSIONS.movementRead) && {
            value: "movements",
            label: L.skuMovementsTitle,
            content: (
              <SkuMovementsSection key={sku} sku={sku} inWarehouseTab={prefix !== undefined} />
            ),
          },
        ];
        return tabs.filter((tab): tab is ItemTab => tab !== false);
      }}
    />
  );
}
