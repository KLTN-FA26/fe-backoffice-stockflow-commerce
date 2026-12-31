import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { Skeleton } from "@/components/shared/Skeleton";

/** The place of a design's 2D / 3D while it is prepared: the stage's height on a page, all the height in the large view. */
export function ArtworkSkeleton() {
  return <Skeleton role="status" aria-label={LABELS.loading} className="min-h-112 w-full flex-1" />;
}
