import { Suspense } from "react";

import { SalesReviewDetail } from "@/features/design-review";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default async function DesignSalesReviewDetailPage({
  params,
}: PageProps<"/admin/design-sales-reviews/[roundId]">) {
  const { roundId } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <SalesReviewDetail roundId={roundId} />
    </Suspense>
  );
}
