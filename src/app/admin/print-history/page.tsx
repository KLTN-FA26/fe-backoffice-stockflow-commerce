import { Suspense } from "react";

import { PrintHistoryPage } from "@/features/print-method";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function PrintHistoryRoute() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PrintHistoryPage />
    </Suspense>
  );
}
