import { Suspense } from "react";

import { LotTraceDetail } from "@/features/lot-trace";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Chi tiết truy xuất lô `/admin/inventory/lots/{lotId}?warehouseId=&tab=movements` (§E10). */
export default async function Page({ params }: { params: Promise<{ lotId: string }> }) {
  const { lotId } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <LotTraceDetail lotId={lotId} />
    </Suspense>
  );
}
