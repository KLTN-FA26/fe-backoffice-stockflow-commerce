"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatMoney } from "@/lib/format/money";

import { useCopyCandidates } from "../../queries";
import { lastCostOf } from "../../selectors";

const E = COSTING_LABELS.entry;

/**
 * "Lần trước": the SKU's latest cost across requests (`GET /customer-skus/{sku}/cost-copy-candidates`, HOP-DONG-API
 * §4.4), at this line's cartons; a click fills the line. Nothing when this very SKU was never costed.
 */
export function LastCostHint({
  sku,
  cartons,
  onUse,
}: {
  sku: string;
  cartons: number;
  onUse: (digits: string) => void;
}) {
  const candidates = useCopyCandidates(sku, true);
  const last = candidates.data ? lastCostOf(candidates.data, sku, cartons) : null;
  if (last === null) return null;
  return (
    <button
      type="button"
      className="text-accent-text text-xs font-medium hover:underline"
      aria-label={E.applyLast(sku)}
      onClick={() => onUse(last)}
    >
      {E.last}: {formatMoney(Number(last), "VND")}
    </button>
  );
}
