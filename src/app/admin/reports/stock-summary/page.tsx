import { Suspense } from "react";

import { StockSummaryReport } from "@/features/stock-summary";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Xuất–nhập–tồn (HOP-DONG-API-1 §E9) — quyền VIEW_PAGE + READ do `StockSummaryReport` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <StockSummaryReport />
    </Suspense>
  );
}
