import { Suspense } from "react";

import { ReviewRoundWithArtwork } from "@/components/backoffice/design-artwork/ReviewRoundWithArtwork";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default async function ReviewRoundDetailPage({
  params,
}: PageProps<"/admin/design-review-rounds/[roundId]">) {
  const { roundId } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <ReviewRoundWithArtwork roundId={roundId} />
    </Suspense>
  );
}
