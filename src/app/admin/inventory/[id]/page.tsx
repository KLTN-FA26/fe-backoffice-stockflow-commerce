import { Suspense } from "react";

import { InventoryItemDetailWithStock } from "@/components/backoffice/InventoryItemDetailWithStock";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tồn kho của một SKU (mọi kho) — quyền VIEW_PAGE do `InventoryItemDetail` kiểm, mỗi mục tồn tự kiểm quyền đọc. */
export default async function InventoryItemDetailPage({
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
