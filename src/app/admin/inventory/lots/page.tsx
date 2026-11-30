import { Suspense } from "react";

import { LotTraceList } from "@/features/lot-trace";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Truy xuất lô (HOP-DONG-API-1 §E10) — trang đơn mở `?orderId=`; quyền do `LotTraceList` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <LotTraceList />
    </Suspense>
  );
}
