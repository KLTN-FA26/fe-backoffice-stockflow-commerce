import { QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { Skeleton } from "@/components/shared/Skeleton";

/** First load (api-conventions: skeleton in the layout's shape): the "latest budget" heading, its figures, its batches. */
export function EstimateSkeleton() {
  return (
    <div role="status" aria-label={L.card.loading} className="space-y-2">
      <Skeleton className="h-3 w-40" />
      <Skeleton className="h-3 w-64 max-w-full" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-8" />
        ))}
      </div>
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
