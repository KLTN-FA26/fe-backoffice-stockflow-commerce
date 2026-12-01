import { Suspense } from "react";

import { InventoryItemDetailWithStock } from "@/components/backoffice/InventoryItemDetailWithStock";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tồn của một SKU chỉ trong kho của tab "Kho" (kho đọc từ context của tab). */
export default async function WarehouseStockItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <InventoryItemDetailWithStock id={id} />
    </Suspense>
  );
}
