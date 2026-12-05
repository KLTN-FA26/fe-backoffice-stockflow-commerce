import { Suspense } from "react";

import { ReceiptsBookReport } from "@/features/accounting-report";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Sổ thu tiền (K7, BE `GET /reports/accounting/receipts-book`) — quyền `reporting-accounting` VIEW_PAGE + READ do `ReceiptsBookReport` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ReceiptsBookReport />
    </Suspense>
  );
}
