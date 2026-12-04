/**
 * Quote pricing DTO parts of the pricing plan 2026-12-03, read tolerantly like every response (`omittedOrNull`, a status
 * the screen does not know yet reads "UNKNOWN"):
 * - §2: the shipping fee by distance band × m³ — `distanceShippingFee` of the budget run (Q3) and `shippingFeeDetail` of the
 *   quote (as sent, or the draft's newest run). Never the vehicle budget.
 * - §4: a line's surcharge per carton with the reason the customer reads, and the CARTON_SURCHARGE fee the BE derives.
 */

import { z } from "zod";

import { DISTANCE_FEE_STATUSES } from "@/constants/statuses";
import { omittedOrNull } from "@/lib/validation/primitives";

import { tolerantEnum } from "./quote-freight-schemas";

export const distanceFeeStatusSchema = tolerantEnum(DISTANCE_FEE_STATUSES);

/** A list or map that may come as null or be left out reads empty. */
const orEmpty = <T extends z.ZodType>(schema: z.ZodArray<T>) =>
  schema.nullish().transform((value) => value ?? []);

/** One batch priced by distance: subtotal = dropFee + volumeFee + extraKmFee, then the minimum and the rounding. */
export const distanceFeeBatchSchema = z.object({
  batchNo: z.number().int(),
  volumeM3: z.number(),
  dropFee: omittedOrNull(z.number()),
  volumeFee: omittedOrNull(z.number()),
  extraKmFee: omittedOrNull(z.number()),
  subtotal: omittedOrNull(z.number()),
  minimumApplied: z
    .boolean()
    .nullish()
    .transform((value) => value ?? false),
  fee: omittedOrNull(z.number()),
});

/**
 * The parts both shapes share. `km` null when there is no road distance; `fee` / `distanceFee` null when not priced.
 * `unmeasuredSkus` (pricing round 2 item 5): the SKUs whose carton has no size — status `INCOMPLETE`, nothing priced.
 */
const distanceFeeShape = {
  policyId: omittedOrNull(z.string()),
  policyVersionNo: omittedOrNull(z.number().int()),
  status: distanceFeeStatusSchema,
  km: omittedOrNull(z.number()),
  bandCode: omittedOrNull(z.string()),
  bandChosenByHand: z.boolean().default(false),
  batches: orEmpty(z.array(distanceFeeBatchSchema)),
  unmeasuredSkus: orEmpty(z.array(z.string())),
};

/**
 * One band of the policy in force (`QuoteShippingEstimateResponses.DistanceBand`): (fromKm, toKm], the last open (toKm
 * null) with its per-km rate. `choosableByHand` false for a band that needs the km (BE 400
 * `refusal.freightPolicy.openBandByHand` when picked by hand).
 */
export const distanceBandOptionSchema = z.object({
  code: z.string(),
  fromKm: z.number(),
  toKm: omittedOrNull(z.number()),
  dropFee: omittedOrNull(z.number()),
  pricePerM3: omittedOrNull(z.number()),
  pricePerExtraKm: omittedOrNull(z.number()),
  choosableByHand: z
    .boolean()
    .nullish()
    .transform((value) => value ?? false),
});

/**
 * `QuoteShippingBudgetResponse.distanceShippingFee`: per SKU, the fee shared by volume, rounded up per carton, and the
 * bands of the policy in force (the hand band picker reads them here — no settings permission, no second request).
 */
export const distanceShippingFeeSchema = z.object({
  ...distanceFeeShape,
  fee: omittedOrNull(z.number()),
  suggestedSurchargePerCarton: z
    .record(z.string(), z.number())
    .nullish()
    .transform((value) => value ?? {}),
  bands: orEmpty(z.array(distanceBandOptionSchema)),
});

/**
 * `QuoteResponse.ShippingFeeBatch`: the batch as the policy prices it, and `chargedFee` — the lines' surcharges × their
 * cartons in the batch, what the offer charges for this trip (null when the fee was typed, not derived from the lines).
 */
export const shippingFeeDetailBatchSchema = distanceFeeBatchSchema.extend({
  chargedFee: omittedOrNull(z.number()),
});

/** `QuoteResponse.shippingFeeDetail`: what the customer reads once sent; `shippingFee` = the SHIPPING_FEE as it stands. */
export const shippingFeeDetailSchema = z.object({
  ...distanceFeeShape,
  batches: orEmpty(z.array(shippingFeeDetailBatchSchema)),
  revision: z.number().int(),
  sent: z.boolean().default(false),
  distanceFee: omittedOrNull(z.number()),
  shippingFee: omittedOrNull(z.number()),
  computedAt: omittedOrNull(z.string()),
  /**
   * Pricing round 2 item 11: `shippingFee − distanceFee` — the per-carton surcharges are the fee shared by volume and
   * rounded up per carton, so the fee charged is at least the fee computed; null when nothing was priced.
   */
  roundingDifference: omittedOrNull(z.number()),
});

/** Pricing plan §4 — the line fields (`QuoteResponse.Line`). */
export const quoteLineSurchargeFields = {
  cartonSurchargePerCarton: omittedOrNull(z.number()),
  cartonSurchargeReason: omittedOrNull(z.string()),
};

/** Pricing plan §3, §4 — the fee fields (`QuoteResponse.Fee`): CARTON_SURCHARGE carries its reason, rate and cartons. */
export const quoteFeeSurchargeFields = {
  reason: omittedOrNull(z.string()),
  cartonSurchargePerCarton: omittedOrNull(z.number()),
  cartons: omittedOrNull(z.number().int()),
};
