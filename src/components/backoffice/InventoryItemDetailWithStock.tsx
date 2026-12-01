"use client";

import { useOptionalWorkspaceWarehouse } from "@/lib/workspace";
import { SkuMovementsSection, SkuStockSections } from "@/features/inventory";
import { InventoryItemDetail } from "@/features/inventory-item/components/detail/InventoryItemDetail";

/**
 * Lớp ghép chi tiết tồn kho theo SKU: `inventory-item` không import `inventory` (feature-architecture.md), nên đây đưa
 * các mục tồn vào khe `stockSlot`. Một màn, hai chỗ: Tổng quan tồn kho (mọi kho trong phạm vi) và tab "Kho" (chỉ kho
 * của tab — đọc từ context của tab).
 */
export function InventoryItemDetailWithStock({ id }: { id: string }) {
  const prefix = useOptionalWorkspaceWarehouse()?.prefix;
  return (
    <InventoryItemDetail
      id={id}
      stockSlot={(sku) => (
        <>
          <SkuStockSections key={sku} sku={sku} fixedWarehouse={prefix} />
          <SkuMovementsSection
            key={`moves:${sku}`}
            sku={sku}
            inWarehouseTab={prefix !== undefined}
          />
        </>
      )}
    />
  );
}
