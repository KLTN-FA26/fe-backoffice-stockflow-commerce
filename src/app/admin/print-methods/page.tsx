import { Suspense } from "react";

import { PrintMethodList } from "@/features/print-method";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function PrintMethodsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <PrintMethodList />
    </Suspense>
  );
}
