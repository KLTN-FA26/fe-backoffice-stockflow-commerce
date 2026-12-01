/**
 * Shipping budget of a quote — `POST /quote-shipping-estimates/budget` (HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q3).
 * The request schema is strict and mirrors `QuoteShippingEstimateRequests.Budget`; the response is parsed once at the
 * boundary, tolerant like every response (not strict, `omittedOrNull`, enums that may grow read "UNKNOWN"). Staff only:
 * the customer never sees a budget, a vehicle or a price source (§1.6).
 */

import { z } from "zod";

import {
  QUOTE_BATCHES_MAX,
  QUOTE_SHIPPING_BUDGET_MAX_LINE_CARTONS,
  QUOTE_SHIPPING_BUDGET_MAX_LINES,
} from "@/constants/labels-quote-shipping";
import { beUuid, omittedOrNull } from "@/lib/validation/primitives";

import {
  freightNotPricedReasonSchema,
  freightRouteKindSchema,
  freightStatusSchema,
  tolerantEnum,
} from "./quote-freight-schemas";
import {
  MISSING_REASONS,
  legacyShippingSnapshotShape,
  vehicleOptionSchema,
} from "./shipping-estimate-schemas";

export const FREIGHT_PRICE_SOURCES = ["AHAMOVE_ESTIMATE", "RENTAL_PRICE"] as const;
/** Why the carrier's price was not used for a batch (§1.3). */
export const CARRIER_PRICE_MISSING_REASONS = [
  "NO_ADDRESS",
  "NO_API_CARRIER",
  "NO_PICKUP_POINT",
  "INTER_PROVINCE",
  "NO_SERVICE_CODE",
  "CARRIER_REFUSED",
  "CARRIER_NO_ANSWER",
] as const;

/* ── Request (strict, mirrors the BE DTO) ────────────────────────────── */

const budgetRequestLineSchema = z
  .object({
    sku: z.string().min(1),
    cartons: z.number().int().min(1).max(QUOTE_SHIPPING_BUDGET_MAX_LINE_CARTONS),
    batchCartons: z.array(z.number().int().min(0)).min(1).max(QUOTE_BATCHES_MAX).optional(),
  })
  .strict();

/**
 * `QuoteShippingEstimateRequests.Budget`. `quoteId` stores the run as the quote's newest estimate (what a send matches,
 * §1.8); `customerId` goes with an address when there is no quote yet. One of the address or the province (§1.7: a
 * draft may estimate by province only).
 */
export const quoteShippingBudgetInputSchema = z
  .object({
    quoteId: beUuid.optional(),
    customerId: beUuid.optional(),
    originWarehouseId: beUuid,
    deliveryAddressId: beUuid.optional(),
    deliveryProvinceCode: z.string().min(1).max(20).optional(),
    plannedDeliveryBatches: z.number().int().min(1).max(QUOTE_BATCHES_MAX),
    lines: z.array(budgetRequestLineSchema).min(1).max(QUOTE_SHIPPING_BUDGET_MAX_LINES),
  })
  .strict()
  .refine((input) => !!input.deliveryAddressId || !!input.deliveryProvinceCode, {
    path: ["deliveryAddressId"],
  });

/* ── Response ────────────────────────────────────────────────────────── */

const missingReasonSchema = tolerantEnum(MISSING_REASONS);

/** One planned batch: its goods, the vehicle chosen and the price of one, with where the price came from (§1.3). */
export const budgetBatchSchema = z.object({
  batchNo: z.number().int(),
  cartons: z.number().int(),
  volumeM3: z.number(),
  weightKg: z.number(),
  status: freightStatusSchema,
  notPricedReason: freightNotPricedReasonSchema,
  chosen: omittedOrNull(
    z.object({
      vehicleTypeId: z.string(),
      code: z.string(),
      name: z.string(),
      vehicles: z.number().int(),
      lastVehicleFillPercent: omittedOrNull(z.number()),
    }),
  ),
  options: z.array(vehicleOptionSchema).default([]),
  priceSource: omittedOrNull(tolerantEnum(FREIGHT_PRICE_SOURCES)),
  carrierPriceMissing: omittedOrNull(tolerantEnum(CARRIER_PRICE_MISSING_REASONS)),
  carrierCode: omittedOrNull(z.string()),
  carrierRefusalCode: omittedOrNull(z.string()),
  serviceCode: omittedOrNull(z.string()),
  /** `FakeAhamoveGateway` answers by formula: the estimate says so (§1.3). */
  carrierEnvironment: omittedOrNull(z.string()),
  unitPriceInclVat: omittedOrNull(z.number()),
  unitVat: omittedOrNull(z.number()),
  unitPriceExclVat: omittedOrNull(z.number()),
  costExclVat: omittedOrNull(z.number()),
});

/** One carton line: its volume share of the budget and the suggested surcharge, rounded up (§1.5). */
export const budgetLineSchema = z.object({
  sku: z.string(),
  cartons: z.number().int(),
  batchCartons: z.array(z.number().int()).default([]),
  cartonVolumeM3: omittedOrNull(z.number()),
  volumeM3: omittedOrNull(z.number()),
  estimable: z.boolean(),
  missingReason: omittedOrNull(missingReasonSchema),
  budgetShare: omittedOrNull(z.number()),
  budgetPerCarton: omittedOrNull(z.number()),
  suggestedSurchargePerCarton: omittedOrNull(z.number()),
});

/** `QuoteShippingBudgetResponse`: `NOT_PRICED` is an answer (200), not an error — Sales then type the surcharges. */
export const quoteShippingBudgetSchema = z.object({
  estimateId: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  computedAt: z.string(),
  computedByName: omittedOrNull(z.string()),
  originWarehouseId: omittedOrNull(z.string()),
  deliveryProvinceCode: omittedOrNull(z.string()),
  routeKind: freightRouteKindSchema,
  contingencyPercent: z.number(),
  status: freightStatusSchema,
  notPricedReason: freightNotPricedReasonSchema,
  totals: z.object({
    cartons: z.number().int(),
    volumeM3: z.number(),
    weightKg: z.number(),
    missing: z.array(z.object({ sku: z.string(), reason: missingReasonSchema })).default([]),
  }),
  batches: z.array(budgetBatchSchema).default([]),
  estimatedCost: omittedOrNull(z.number()),
  budget: omittedOrNull(z.number()),
  lines: z.array(budgetLineSchema).default([]),
  suggestedFee: omittedOrNull(z.number()),
  suggestedDifference: omittedOrNull(z.number()),
  fingerprint: omittedOrNull(z.string()),
});

/** What a send recorded per line (§1.8 step 2): the surcharge Sales set and its line fee. */
export const sentSurchargeSchema = z.object({
  sku: z.string(),
  cartons: z.number().int(),
  surchargePerCarton: omittedOrNull(z.number()),
  lineFee: omittedOrNull(z.number()),
});

/**
 * SE3 `QuoteShippingSnapshot`: what a send recorded (append-only). A budget snapshot (`method = BUDGET`, §1.8) carries the
 * budget, the batches with their price sources, the fee and its difference; one sent before carries only the v1 fields.
 */
export const quoteShippingSnapshotSchema = z.object({
  ...legacyShippingSnapshotShape,
  method: omittedOrNull(z.string()),
  status: omittedOrNull(freightStatusSchema),
  notPricedReason: freightNotPricedReasonSchema,
  routeKind: omittedOrNull(freightRouteKindSchema),
  contingencyPercent: omittedOrNull(z.number()),
  estimatedCost: omittedOrNull(z.number()),
  budget: omittedOrNull(z.number()),
  batches: z.array(budgetBatchSchema).default([]),
  lines: z.array(budgetLineSchema).default([]),
  shippingFee: omittedOrNull(z.number()),
  surcharges: z.array(sentSurchargeSchema).default([]),
  difference: omittedOrNull(z.number()),
  differencePercent: omittedOrNull(z.number()),
});

/** SE3 response (Q4): the newest budget run of the quote and the snapshots taken at each send, newest first. */
export const quoteShippingEstimatesSchema = z.object({
  latestBudget: omittedOrNull(quoteShippingBudgetSchema),
  sent: z.array(quoteShippingSnapshotSchema).default([]),
});
