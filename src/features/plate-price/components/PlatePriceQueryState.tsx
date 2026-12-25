"use client";

import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Skeleton } from "@/components/ui/skeleton";

const COPY = {
  pageTitle: L.title,
  notFoundTitle: L.empty,
  notFoundDescription: L.failed,
  forbiddenDescription: L.noRead,
  noReadDescription: L.noRead,
};

interface PlatePriceQueryStateProps {
  error: unknown;
  pending: boolean;
  retry: () => void;
}

/** Loading and load errors of one block (403 / 5xx / network / contract kept apart by `LoadErrorState`). */
export function PlatePriceQueryState({ error, pending, retry }: PlatePriceQueryStateProps) {
  if (error) return <LoadErrorState inline error={error} copy={COPY} onRetry={retry} />;
  if (pending) return <Skeleton className="h-40 w-full" />;
  return null;
}
