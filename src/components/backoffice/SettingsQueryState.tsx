"use client";

import { PRICING_LABELS as L, PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";

import { Skeleton } from "../ui/skeleton";
import { LoadErrorState } from "./LoadErrorState";

const COPY = {
  pageTitle: L.title,
  notFoundTitle: L.empty,
  notFoundDescription: M.failed,
  forbiddenDescription: L.noRead,
  noReadDescription: L.noRead,
};

interface SettingsQueryStateProps {
  error: unknown;
  pending: boolean;
  retry: () => void;
}

export function SettingsQueryState({ error, pending, retry }: SettingsQueryStateProps) {
  if (error) return <LoadErrorState inline error={error} copy={COPY} onRetry={retry} />;
  if (pending) return <Skeleton className="h-24 w-full" />;
  return null;
}
