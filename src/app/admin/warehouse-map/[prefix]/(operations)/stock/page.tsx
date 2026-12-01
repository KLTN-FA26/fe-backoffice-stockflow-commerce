import { Suspense } from "react";

import { InventoryItemList } from "@/features/inventory-item/components/InventoryItemList";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tồn kho theo SKU trong tab "Kho" — cùng màn Tổng quan tồn kho; link sang chi tiết ở lại trong kho. */
export default function WarehouseStockPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <InventoryItemList />
    </Suspense>
  );
}
