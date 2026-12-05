/**
 * Shipping budget of a quote — `POST /quote-shipping-estimates/budget` (HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q3).
 * The request schema is strict and mirrors `QuoteShippingEstimateRequests.Budget`; the response is parsed once at the
 * boundary, tolerant like every response (not strict, `omittedOrNull`, enums that may grow read "UNKNOWN"). Since the owner
 * decision of 2026-12-05 it prices only the fee by distance band × m³: the vehicle budget, its batches, route, contingency
 * and differences are no longer read (an older backend may still send them; zod drops unknown keys). Staff only.
 */

import { z } from "zod";

import {
  QUOTE_BATCHES_MAX,
  QUOTE_SHIPPING_BUDGET_MAX_LINE_CARTONS,
  QUOTE_SHIPPING_BUDGET_MAX_LINES,
} from "@/constants/labels-quote-shipping";
import { beUuid, omittedOrNull } from "@/lib/validation/primitives";

import { tolerantEnum } from "./quote-freight-schemas";
import { distanceShippingFeeSchema } from "./quote-pricing-schemas";
import { MISSING_REASONS, legacyShippingSnapshotShape } from "./shipping-estimate-schemas";

/** Price source of a batch (§1.3). BE #569: no carrier (Ahamove) price any more — the rental catalogue is the only source. */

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
    /** Pricing plan §2: the distance band Sales choose when there is no road distance; omitted = ask the distance. */
    distanceBandCode: z.string().min(1).max(10).optional(),
  })
  .strict()
  .refine((input) => !!input.deliveryAddressId || !!input.deliveryProvinceCode, {
    path: ["deliveryAddressId"],
  });

/* ── Response ────────────────────────────────────────────────────────── */

const missingReasonSchema = tolerantEnum(MISSING_REASONS);

/**
 * One carton line (pricing round 2 item 4): `suggestedSurchargePerCarton` is the DISTANCE fee shared by volume, rounded
 * up — what "Dùng gợi ý" types. Null when the distance fee was not priced.
 */
export const budgetLineSchema = z.object({
  sku: z.string(),
  cartons: z.number().int(),
  batchCartons: z.array(z.number().int()).default([]),
  cartonVolumeM3: omittedOrNull(z.number()),
  volumeM3: omittedOrNull(z.number()),
  estimable: z.boolean(),
  missingReason: omittedOrNull(missingReasonSchema),
  suggestedSurchargePerCarton: omittedOrNull(z.number()),
});

/** `QuoteShippingBudgetResponse`: a fee not priced is an answer (200), not an error — Sales then type the surcharges. */
export const quoteShippingBudgetSchema = z.object({
  estimateId: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  computedAt: z.string(),
  computedByName: omittedOrNull(z.string()),
  originWarehouseId: omittedOrNull(z.string()),
  deliveryProvinceCode: omittedOrNull(z.string()),
  totals: z.object({
    cartons: z.number().int(),
    volumeM3: z.number(),
    weightKg: z.number(),
    missing: z.array(z.object({ sku: z.string(), reason: missingReasonSchema })).default([]),
  }),
  lines: z.array(budgetLineSchema).default([]),
  /**
   * Σ suggestion × cartons over the lines with a distance suggestion; null without a distance policy (or when the distance
   * fee was not priced).
   */
  suggestedFee: omittedOrNull(z.number()),
  fingerprint: omittedOrNull(z.string()),
  /** Pricing plan §2: the shipping fee by distance band × m³ — the source of the per-carton suggestion. */
  distanceShippingFee: omittedOrNull(distanceShippingFeeSchema),
});

/** What a send recorded per line (§1.8 step 2): the surcharge Sales set and its line fee. */
export const sentSurchargeSchema = z.object({
  sku: z.string(),
  cartons: z.number().int(),
  surchargePerCarton: omittedOrNull(z.number()),
  lineFee: omittedOrNull(z.number()),
});

/**
 * SE3 `QuoteShippingSnapshot`: what a send recorded (append-only, §1.8): the totals, the lines, the fee sent and each
 * line's surcharge.
 */
export const quoteShippingSnapshotSchema = z.object({
  ...legacyShippingSnapshotShape,
  method: omittedOrNull(z.string()),
  lines: z.array(budgetLineSchema).default([]),
  shippingFee: omittedOrNull(z.number()),
  surcharges: z.array(sentSurchargeSchema).default([]),
});

/** SE3 response (Q4): the newest budget run of the quote and the snapshots taken at each send, newest first. */
export const quoteShippingEstimatesSchema = z.object({
  latestBudget: omittedOrNull(quoteShippingBudgetSchema),
  sent: z.array(quoteShippingSnapshotSchema).default([]),
});
