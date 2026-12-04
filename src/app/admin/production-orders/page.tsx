import { Suspense } from "react";

import { ProductionWorkspace } from "@/features/production-order/components/ProductionWorkspace";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function ProductionOrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ProductionWorkspace />
    </Suspense>
  );
}
