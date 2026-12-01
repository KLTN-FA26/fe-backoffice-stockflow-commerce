import { Suspense } from "react";

import { InventoryItemList } from "@/features/inventory-item/components/InventoryItemList";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tổng quan tồn kho — danh sách SKU, mọi kho trong phạm vi; quyền VIEW_PAGE do `InventoryItemList` kiểm. */
export default function InventoryPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <InventoryItemList />
    </Suspense>
  );
}
