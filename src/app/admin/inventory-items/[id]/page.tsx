import { Suspense } from "react";

import { InventoryItemDetailWithStock } from "@/components/backoffice/InventoryItemDetailWithStock";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Chi tiết hồ sơ hàng tồn + tồn của SKU — quyền VIEW_PAGE do `InventoryItemDetail` kiểm, mỗi mục tồn tự kiểm quyền đọc. */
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
