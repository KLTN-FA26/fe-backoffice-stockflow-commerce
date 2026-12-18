import { Suspense } from "react";

import { RouteChangeList } from "@/features/pricing-request";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <RouteChangeList />
    </Suspense>
  );
}
