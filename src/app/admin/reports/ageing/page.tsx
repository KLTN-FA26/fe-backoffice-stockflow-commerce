import { Suspense } from "react";

import { AgeingReport } from "@/features/accounting-report";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tuổi nợ (K7, BE `GET /reports/accounting/ageing`) — quyền `reporting-accounting` VIEW_PAGE + READ do `AgeingReport` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <AgeingReport />
    </Suspense>
  );
}
