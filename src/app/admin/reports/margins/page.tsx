import { Suspense } from "react";

import { MarginReport } from "@/features/margin-report";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Báo cáo biên (BE `GET /reports/margins/**`) — quyền VIEW_PAGE + READ do `MarginReport` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <MarginReport />
    </Suspense>
  );
}
