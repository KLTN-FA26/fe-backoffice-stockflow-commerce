"use client";

import { Route } from "lucide-react";

import { DISTANCE_FEE_LABELS as D } from "@/constants/labels-quote-pricing";
import { handBands, offersBandPicker } from "@/features/quote/pricing-selectors";
import { StatusTag } from "@/components/shared/StatusTag";

import { focusFieldById } from "../form/focus-first-invalid";

import { DistanceBandPicker } from "./DistanceBandPicker";
import { DistanceFeeBreakdown } from "./DistanceFeeBreakdown";

import type { DistanceShippingFee } from "@/features/quote/types";

/**
 * "Phí vận chuyển theo khoảng cách" of the quote form (pricing plan 2026-12-03 §2, flow audit round 2 B2): the fee by
 * distance band × m³ of the current run — what the per-carton suggestions come from — and, ONLY when there is no road
 * km, the band picker over the run's own `bands` that may be chosen by hand (pricing round 2 item 6; BO note 2026-12-03:
 * no settings permission, no second request). A run without the part (an older BE) shows nothing.
 */
export function DistanceFeePanel({
  fee,
  bandCode,
  pending,
  onChooseBand,
}: {
  fee: DistanceShippingFee | null;
  bandCode: string | null;
  pending: boolean;
  onChooseBand: (code: string) => void;
}) {
  if (!fee) return null;
  const bands = offersBandPicker(fee) ? handBands(fee) : [];
  return (
    <section aria-labelledby="quote-distance-fee-title" className="space-y-2">
      <h3
        id="quote-distance-fee-title"
        className="text-ink-primary flex items-center gap-2 text-xs font-semibold"
      >
        <Route className="size-3.5" aria-hidden="true" /> {D.title}
      </h3>
      <DistanceFeeBreakdown
        fee={{ ...fee, total: fee.fee }}
        onReselectAddress={() => focusFieldById("quote-delivery-address")}
      />
      {offersBandPicker(fee) &&
        (bands.length > 0 ? (
          <DistanceBandPicker
            bands={bands}
            value={fee.bandChosenByHand ? (fee.bandCode ?? bandCode) : bandCode}
            disabled={pending}
            onChoose={onChooseBand}
          />
        ) : (
          fee.bands.length > 0 && <StatusTag tone="warning">{D.noHandBand}</StatusTag>
        ))}
    </section>
  );
}
