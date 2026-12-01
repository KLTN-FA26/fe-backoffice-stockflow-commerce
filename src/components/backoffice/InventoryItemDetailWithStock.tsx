"use client";

import { SkuMovementsSection, SkuStockSections } from "@/features/inventory";
import { InventoryItemDetail } from "@/features/inventory-item/components/detail/InventoryItemDetail";

import type { ItemStockSlot } from "@/features/inventory-item/components/detail/InventoryItemDetail";

/**
 * Lớp ghép chi tiết Hồ sơ hàng tồn với tồn của SKU: `inventory-item` không import `inventory`
 * (feature-architecture.md), nên đây đưa các mục tồn vào khe `stockSlot`. Khe là hàm nên không truyền
 * thẳng từ Server Component `page.tsx` được.
 */
const renderStock: ItemStockSlot = (sku) => (
  <>
    <SkuStockSections key={sku} sku={sku} />
    <SkuMovementsSection key={`moves:${sku}`} sku={sku} />
  </>
);

export function InventoryItemDetailWithStock({ id }: { id: string }) {
  return <InventoryItemDetail id={id} stockSlot={renderStock} />;
}
