/**
 * Shipping estimate of a quote — the base DTO pieces (HOP-DONG-API-2 §C5): carton totals and the fields every send
 * snapshot carries. The estimate itself and the SE3 response are in `shipping-budget-schemas.ts`. Jackson `non_null`: a null field is left out, hence
 * `omittedOrNull`. Enums the BE may grow read tolerantly (an unknown missing reason becomes "UNKNOWN").
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

export const MISSING_REASONS = ["NO_CARTON", "NO_CARTON_SIZE", "UNKNOWN_SKU"] as const;

const missingReasonSchema = z.union([
  z.enum(MISSING_REASONS),
  z.string().transform((): "UNKNOWN" => "UNKNOWN"),
]);

const amountsShape = {
  cartons: z.number().int(),
  volumeM3: z.number(),
  weightKg: z.number(),
};

/** SE1 `QuoteShippingTotals`. */
export const quoteShippingTotalsSchema = z.object({
  ...amountsShape,
  lines: z
    .array(
      z.object({
        sku: z.string(),
        cartons: z.number().int(),
        volumeM3: omittedOrNull(z.number()),
        weightKg: omittedOrNull(z.number()),
        estimable: z.boolean(),
      }),
    )
    .default([]),
  missing: z.array(z.object({ sku: z.string(), reason: missingReasonSchema })).default([]),
});

/**
 * The fields every SE3 `QuoteShippingSnapshot` carries; `quoteShippingSnapshotSchema` (shipping-budget-schemas) adds the
 * fee and the lines. The vehicles of snapshots sent before the budget are no longer read (owner decision 2026-12-05).
 */
export const legacyShippingSnapshotShape = {
  revision: z.number().int(),
  plannedDeliveryBatches: z.number().int(),
  totals: omittedOrNull(quoteShippingTotalsSchema),
  sentAt: z.string(),
  sentByName: omittedOrNull(z.string()),
};
