import { Suspense } from "react";

import { PrintRulesPage } from "@/features/print-method";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function PrintRulesRoute() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <PrintRulesPage />
    </Suspense>
  );
}
