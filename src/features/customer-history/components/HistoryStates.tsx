import { CUSTOMER_HISTORY_LABELS as L } from "@/constants/labels-customer-history";
import { Skeleton } from "@/components/shared/Skeleton";

import { customerHistoryErrorMessage } from "../errors";

/** Shape of the tab while it loads: the figures panel, then a table. */
export function HistorySkeleton({ label = L.loading }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-5">
      <Skeleton className="h-28" />
      <Skeleton className="h-40" />
    </div>
  );
}

/** A load error with the BE's reason and a retry. */
export function HistoryError({
  error,
  retry,
  fallback,
}: {
  error: unknown;
  retry: () => void;
  fallback?: string;
}) {
  return (
    <p role="alert" className="text-danger text-[0.8125rem]">
      {customerHistoryErrorMessage(error, fallback)}{" "}
      <button type="button" className="underline" onClick={retry}>
        {L.retry}
      </button>
    </p>
  );
}
