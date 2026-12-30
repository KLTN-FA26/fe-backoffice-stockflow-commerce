import { ORDER_DOCUMENT_LABELS } from "@/constants/labels-order-document";

import { ApiError } from "@/lib/api/error";

import { Skeleton } from "@/components/ui/skeleton";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * A fact read by a call of its own: a placeholder while it loads, so the sheet does not jump; words when it fails; null -
 * and so no row at all - when the viewer may not read it (the call is off) or the order has none (404).
 */
export function loadedValue<T>(
  query: UseQueryResult<T, unknown>,
  render: (data: T) => ReactNode,
): ReactNode {
  if (query.isSuccess) return render(query.data);
  if (query.isPending)
    return query.fetchStatus === "idle" ? null : (
      <Skeleton className="h-5 w-28" aria-hidden="true" />
    );
  if (query.error instanceof ApiError && query.error.status === 404) return null;
  return (
    <span className="text-ink-secondary text-sm font-normal">{ORDER_DOCUMENT_LABELS.failed}</span>
  );
}
