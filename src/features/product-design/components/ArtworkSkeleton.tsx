import { Loader2 } from "lucide-react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { Skeleton } from "@/components/shared/Skeleton";

/**
 * The place of a design's 2D / 3D while it is prepared: the stage's height on a page, all the height in the large view.
 * What is being waited for is written in it: a `.glb` takes seconds, and an empty frame reads as a broken one. The words
 * stand over the skeleton, not in it, so they do not fade with its pulse.
 */
export function ArtworkSkeleton({ label = LABELS.loading }: { label?: string }) {
  return (
    <div className="relative flex min-h-112 w-full flex-1 items-center justify-center">
      <Skeleton aria-hidden className="absolute inset-0" />
      <p role="status" className="text-ink-secondary relative flex items-center gap-2 text-sm">
        <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
        {label}
      </p>
    </div>
  );
}
