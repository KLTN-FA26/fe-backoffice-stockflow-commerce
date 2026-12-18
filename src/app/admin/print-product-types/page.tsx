import { Suspense } from "react";

import { ProductTypesPage } from "@/features/print-method";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function PrintProductTypesPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ProductTypesPage />
    </Suspense>
  );
}
