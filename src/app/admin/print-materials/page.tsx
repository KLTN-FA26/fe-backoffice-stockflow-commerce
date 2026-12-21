import { Suspense } from "react";

import { PrintMaterialsPage } from "@/features/print-method";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function PrintMaterialsRoute() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PrintMaterialsPage />
    </Suspense>
  );
}
