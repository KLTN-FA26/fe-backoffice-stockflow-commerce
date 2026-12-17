import { Suspense } from "react";

import { CostRequestList } from "@/features/cost-sheet";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Chờ giá vốn (BR-Q20) — `CostRequestList` checks sales-cost-requests:READ (the resource has no VIEW_PAGE). */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CostRequestList />
    </Suspense>
  );
}
