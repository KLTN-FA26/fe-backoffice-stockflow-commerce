"use client";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Skeleton } from "@/components/ui/skeleton";

const COPY = {
  pageTitle: L.title,
  notFoundTitle: L.empty,
  notFoundDescription: L.failed,
  forbiddenDescription: L.noRead,
  noReadDescription: L.noRead,
};

interface MarginQueryStateProps {
  error: unknown;
  pending: boolean;
  retry: () => void;
  /** Skeleton height class matching the block it stands in for. */
  skeleton?: string;
}

/** Loading and load errors of one block (403 / 5xx / network / contract kept apart by `LoadErrorState`). */
export function MarginQueryState({
  error,
  pending,
  retry,
  skeleton = "h-24",
}: MarginQueryStateProps) {
  if (error) return <LoadErrorState inline error={error} copy={COPY} onRetry={retry} />;
  if (pending) return <Skeleton className={`${skeleton} w-full`} />;
  return null;
}
