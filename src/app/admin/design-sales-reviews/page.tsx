import { Suspense } from "react";

import { SalesReviewList } from "@/features/design-review";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function DesignSalesReviewsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <SalesReviewList />
    </Suspense>
  );
}
