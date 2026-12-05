import { Suspense } from "react";

import { FinanceOverviewView } from "@/features/reporting";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Tổng quan tài chính (duyệt 05/12) — quyền `reporting-finance` VIEW_PAGE + READ do `FinanceOverviewView` kiểm. */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <FinanceOverviewView />
    </Suspense>
  );
}
