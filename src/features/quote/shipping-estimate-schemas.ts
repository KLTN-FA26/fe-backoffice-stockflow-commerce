/**
 * Shipping estimate of a quote — the base DTO pieces (HOP-DONG-API-2 §C5): carton totals, a vehicle type's plan, and the
 * snapshot a send recorded before the budget existed (still shown on old quotes). The budget itself and the SE3 response
 * that carries both are in `shipping-budget-schemas.ts`. Jackson `non_null`: a null field is left out, hence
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
 * SE3 `QuoteShippingSnapshot` as recorded before the budget (v1): totals and, when a matching run existed, vehicles. A
 * budget snapshot (`method = BUDGET`) adds its fields on top (`quoteShippingSnapshotSchema` in shipping-budget-schemas).
 */
export const legacyShippingSnapshotShape = {
  revision: z.number().int(),
  plannedDeliveryBatches: z.number().int(),
  totals: omittedOrNull(quoteShippingTotalsSchema),
  whole: omittedOrNull(z.array(vehicleOptionSchema)),
  perBatch: omittedOrNull(z.array(vehicleOptionSchema)),
  sentAt: z.string(),
  sentByName: omittedOrNull(z.string()),
};
