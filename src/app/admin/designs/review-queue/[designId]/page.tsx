import { Suspense } from "react";

import { DesignReviewWithArtwork } from "@/components/backoffice/design-artwork/DesignReviewWithArtwork";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default async function DesignReviewDetailPage({
  params,
}: PageProps<"/admin/designs/review-queue/[designId]">) {
  const { designId } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <DesignReviewWithArtwork id={designId} />
    </Suspense>
  );
}
