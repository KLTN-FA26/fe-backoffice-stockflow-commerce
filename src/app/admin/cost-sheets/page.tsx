import { Suspense } from "react";

import { CostSheetList } from "@/features/cost-sheet";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Giá vốn & khung giá (ADR-0021) — `CostSheetList` checks sales-cost-sheets:VIEW_PAGE. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CostSheetList />
    </Suspense>
  );
}
