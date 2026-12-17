"use client";

import { useState } from "react";

import { usePreviewMarginImpact } from "../mutations";
import { impactKey } from "../selectors";

import type { ImpactInput, MarginImpact } from "../types";

/**
 * "Xem tác động" before "Lưu": a preview stands only for the exact values it measured, so editing a value after it
 * asks for a new preview before the save is offered again.
 */
export function useImpactGate() {
  const preview = usePreviewMarginImpact();
  const [result, setResult] = useState<{ key: string; impact: MarginImpact } | null>(null);
  const impactOf = (input: ImpactInput | null) =>
    input !== null && result !== null && result.key === impactKey(input) ? result.impact : null;
  return {
    isPending: preview.isPending,
    impactOf,
    run: (input: ImpactInput, onError: (error: unknown) => void) =>
      preview.mutate(input, {
        onSuccess: (impact) => setResult({ key: impactKey(input), impact }),
        onError,
      }),
  };
}
