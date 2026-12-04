import { Suspense } from "react";

import { FreightPnlReport } from "@/features/freight-pnl";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Lãi / lỗ vận chuyển (VC-15) — quyền VIEW_PAGE + READ do `FreightPnlReport` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <FreightPnlReport />
    </Suspense>
  );
}
