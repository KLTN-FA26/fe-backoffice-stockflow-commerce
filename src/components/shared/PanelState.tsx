import { UI_LABELS } from "@/constants";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import type { ReactNode } from "react";

/**
 * What a block says in place of its rows: a placeholder while they load, what could not be loaded with a way to try again,
 * or that there are none. One place decides the order, so a failed call never reads as "none yet".
 */
export function PanelState({
  pending = false,
  failed,
  empty,
  onRetry,
}: {
  pending?: boolean;
  /** The sentence for a failed call ("Không tải được các đợt thanh toán."); leave out when the call did not fail. */
  failed?: string | false;
  empty: ReactNode;
  onRetry?: () => void;
}) {
  if (failed)
    return (
      <p role="alert" className="text-ink-secondary text-[0.8125rem]">
        {failed}
        {onRetry && (
          <Button variant="link" size="sm" className="ml-1.5 h-auto p-0" onClick={onRetry}>
            {UI_LABELS.common.retry}
          </Button>
        )}
      </p>
    );
  if (pending) return <Skeleton className="h-16 w-full" />;
  return <p className="text-ink-tertiary text-[0.8125rem]">{empty}</p>;
}
