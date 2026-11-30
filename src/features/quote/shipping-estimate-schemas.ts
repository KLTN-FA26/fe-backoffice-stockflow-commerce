/**
 * Sales shipping estimate of a quote (HOP-DONG-API-2 §C5, SE1–SE3) — DTOs parsed at the boundary. Staff only and never
 * shown to the customer. Jackson `non_null`: a null field is left out, hence `omittedOrNull`. Enums the BE may grow read
 * tolerantly (an unknown missing reason becomes "UNKNOWN").
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

export const MISSING_REASONS = ["NO_CARTON", "NO_CARTON_SIZE", "UNKNOWN_SKU"] as const;

const missingReasonSchema = z.union([
  z.enum(MISSING_REASONS),
  z.string().transform((): "UNKNOWN" => "UNKNOWN"),
]);

/** One request line of SE1 / SE2: a SKU and its cartons (≥ 1); the BE resolves the carton sizes itself. */
export const estimateLineSchema = z.object({ sku: z.string(), cartons: z.number().int().min(1) });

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
 * One vehicle type's plan (`VehicleOption`): vehicles needed, fill of the last one, a reference rental price.
 * `budgetExhausted`: the search ran out of its budget — with no unplaced carton still a complete option. `timedOut`: the
 * type was not planned in time, nothing placed (vehicles 0, every carton unplaced): it carries no figure.
 */
export const vehicleOptionSchema = z.object({
  vehicleTypeId: z.string(),
  code: z.string(),
  name: z.string(),
  vehicles: z.number().int(),
  lastVehicleFillPercent: z.number(),
  unplacedCartons: z.number().int().default(0),
  rentalPrice: omittedOrNull(z.number()),
  currency: omittedOrNull(z.string()),
  budgetExhausted: z.boolean().default(false),
  timedOut: z.boolean().default(false),
});

/**
 * SE2 `QuoteShippingVehicles` (also SE3 `latestOnDemand`). `perBatch` only when `plannedDeliveryBatches` > 1. `cutOff`:
 * every option of the whole quote, or of the even batch, timed out — the BE returns the answer but does not store it as
 * the quote's latest (`estimateId` null); a stored one is never cut off.
 */
export const quoteShippingVehiclesSchema = z.object({
  estimateId: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  plannedDeliveryBatches: z.number().int(),
  totals: quoteShippingTotalsSchema,
  whole: z.array(vehicleOptionSchema).default([]),
  perBatch: omittedOrNull(z.array(vehicleOptionSchema)),
  perBatchTotals: omittedOrNull(z.object(amountsShape)),
  computedAt: z.string(),
  computedByName: omittedOrNull(z.string()),
  cutOff: z.boolean().default(false),
});

/** SE3 `QuoteShippingSnapshot`: what was recorded when a revision was sent; vehicles only when a matching run existed. */
export const quoteShippingSnapshotSchema = z.object({
  revision: z.number().int(),
  plannedDeliveryBatches: z.number().int(),
  totals: quoteShippingTotalsSchema,
  whole: omittedOrNull(z.array(vehicleOptionSchema)),
  perBatch: omittedOrNull(z.array(vehicleOptionSchema)),
  sentAt: z.string(),
  sentByName: omittedOrNull(z.string()),
});

/** SE3 response: the latest on-demand run and the sent snapshots, newest first. */
export const quoteShippingEstimatesSchema = z.object({
  latestOnDemand: omittedOrNull(quoteShippingVehiclesSchema),
  sent: z.array(quoteShippingSnapshotSchema).default([]),
});

export type QuoteShippingTotals = z.infer<typeof quoteShippingTotalsSchema>;
export type VehicleOption = z.infer<typeof vehicleOptionSchema>;
export type QuoteShippingVehicles = z.infer<typeof quoteShippingVehiclesSchema>;
export type QuoteShippingSnapshot = z.infer<typeof quoteShippingSnapshotSchema>;
export type QuoteShippingEstimates = z.infer<typeof quoteShippingEstimatesSchema>;
export type ShippingEstimateLine = z.infer<typeof estimateLineSchema>;
export type MissingReason = z.infer<typeof missingReasonSchema>;
