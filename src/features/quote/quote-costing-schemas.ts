/**
 * The quote round's DTOs (BE PR #680, ADR-0021): a quote's price check by price band, its price review, the Sales
 * Manager's margins, the live price check of a draft and the requote. Read from the BE records, field for field:
 * `QuoteResponse.PriceCheck*` / `PlateFeeCheck` / `PriceReview`, `QuotePriceReviewMarginsResponse`,
 * `PriceCheckRequests` / `PriceCheckResponses`, `RequoteRequest` / `RequoteResponse`, `Quotes.RequotedFromView`.
 *
 * Enum fields are tolerant (`tolerantEnum`: an unknown value reads "UNKNOWN" instead of breaking the page). Money is a
 * number of VND; BE `non_null` leaves a null out of the JSON, hence `omittedOrNull`.
 */
import { z } from "zod";

import { QUOTE_PRICE_REVIEW_OUTCOMES } from "@/constants";
import {
  BAND_LAYERS,
  COST_REQUEST_STATUSES,
  PLATE_FEE_DECISIONS,
  PLATE_FEE_REASONS,
  PLATE_SET_CAUSES,
  PLATE_SET_STATUSES,
  PRICE_CHECK_VERDICTS,
  PRICE_REVIEW_FIGURES_AT,
  PRICE_ZONES,
  QUOTE_PRICE_CHECK,
} from "@/constants/quote-costing";

import { omittedOrNull } from "@/lib/validation/primitives";

import { tolerantEnum } from "./quote-freight-schemas";

export const priceCheckVerdictSchema = tolerantEnum(PRICE_CHECK_VERDICTS);
export const priceZoneSchema = tolerantEnum(PRICE_ZONES);

/* ── On the quote (`QuoteResponse`) ──────────────────────────────────────────────────────────────────── */

/**
 * One break measured against its band (BE `QuoteResponse.PriceCheckTier`), per unit. `floorUnitPrice` /
 * `suggestedUnitPrice` are null when the break has no band (no cost, cost expired, below the lowest break); `unitPrice`
 * null when Sales left it unpriced. Sales never read a cost or a markup, only floor and suggestion (BR-Q10).
 */
export const priceCheckTierDtoSchema = z.object({
  minQuantity: z.number().int(),
  unitPrice: omittedOrNull(z.number()),
  floorUnitPrice: omittedOrNull(z.number()),
  suggestedUnitPrice: omittedOrNull(z.number()),
  costValidUntil: omittedOrNull(z.string()),
  verdict: priceCheckVerdictSchema,
  needsApproval: z.boolean(),
});

/** One quote line measured (BE `PriceCheckLine`). */
export const priceCheckLineDtoSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int(),
  needsApproval: z.boolean(),
  tiers: z.array(priceCheckTierDtoSchema).default([]),
});

/**
 * The plate fee of one SKU against its rule (BE `QuoteResponse.PlateFeeCheck`): REQUIRED (the floor is the set's
 * making, `prefillAmount` the line's suggestion), REFUSED (no fee may be charged: `reason` says why), NOT_READY (no
 * cost or no set yet — the send answers 409). `reason` is null once the quote was sent.
 */
export const plateFeeCheckDtoSchema = z.object({
  sku: z.string(),
  decision: tolerantEnum(PLATE_FEE_DECISIONS),
  reason: omittedOrNull(tolerantEnum(PLATE_FEE_REASONS)),
  floorAmount: omittedOrNull(z.number()),
  prefillAmount: omittedOrNull(z.number()),
  amount: omittedOrNull(z.number()),
  /** AT_OR_ABOVE_SUGGESTED or BELOW_FLOOR; null when no fee is entered or none applies. */
  verdict: omittedOrNull(priceCheckVerdictSchema),
  needsApproval: z.boolean(),
  cause: omittedOrNull(tolerantEnum(PLATE_SET_CAUSES)),
  plateStatus: omittedOrNull(tolerantEnum(PLATE_SET_STATUSES)),
  keepUntil: omittedOrNull(z.string()),
});

/**
 * The quote's price check (BE `PriceCheck`): on a DRAFT the live one, frozen (`snapshot`) once sent or while a review
 * waits. `ready` false = a break or a plate fee has no band (send refused, 409 QUOTE_PRICING_NOT_READY). Absent on a
 * quote with nothing to measure.
 */
export const priceCheckDtoSchema = z.object({
  needsApproval: z.boolean(),
  ready: z.boolean().default(true),
  snapshot: z.boolean().default(false),
  lines: z.array(priceCheckLineDtoSchema).default([]),
  plateFees: z.array(plateFeeCheckDtoSchema).default([]),
});

/**
 * The latest price review (BE `PriceReview`) with the figures of its submission. `note` is the Sales Manager's note on
 * an approval or reason of a refusal (it replaced `reason`); `dueAt` the review's deadline (policy
 * `priceReviewDueHours`).
 */
export const priceReviewDtoSchema = z.object({
  id: z.string(),
  revision: z.number().int(),
  outcome: z.enum(QUOTE_PRICE_REVIEW_OUTCOMES),
  submittedAt: z.string(),
  submittedBy: omittedOrNull(z.string()),
  submittedByName: omittedOrNull(z.string()),
  dueAt: omittedOrNull(z.string()),
  decidedAt: omittedOrNull(z.string()),
  decidedBy: omittedOrNull(z.string()),
  decidedByName: omittedOrNull(z.string()),
  note: omittedOrNull(z.string()),
  lines: z.array(priceCheckLineDtoSchema).default([]),
});

/** B3.1 (BE `Quotes.RequotedFromView`): the quote or the order this draft was drawn up again from — exactly one. */
export const requotedFromDtoSchema = z.object({
  quoteId: omittedOrNull(z.string()),
  orderId: omittedOrNull(z.string()),
});

/* ── The Sales Manager's margins (`GET /quotes/{id}/price-review/margins`) ───────────────────────────── */

/**
 * One break with its cost and band (BE `QuotePriceReviewMarginsResponse.Line`), per unit. `submitted*` are the figures
 * at submission when they differ from now; `zone` may be BELOW_COST here.
 */
export const priceReviewMarginLineDtoSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  minCartons: z.number().int(),
  price: omittedOrNull(z.number()),
  unitCost: omittedOrNull(z.number()),
  floorPrice: omittedOrNull(z.number()),
  suggestedPrice: omittedOrNull(z.number()),
  minMarkupPercent: omittedOrNull(z.number()),
  targetMarkupPercent: omittedOrNull(z.number()),
  layer: omittedOrNull(tolerantEnum(BAND_LAYERS)),
  marginOnPrice: omittedOrNull(z.number()),
  marginAmount: omittedOrNull(z.number()),
  zone: omittedOrNull(priceZoneSchema),
  submittedUnitCost: omittedOrNull(z.number()),
  submittedFloorPrice: omittedOrNull(z.number()),
  submittedZone: omittedOrNull(priceZoneSchema),
});

/** One plate set made for the quote (BE `…Margins.Making`). */
export const priceReviewMakingDtoSchema = z.object({
  plateSetId: z.string(),
  cause: omittedOrNull(tolerantEnum(PLATE_SET_CAUSES)),
  cost: omittedOrNull(z.number()),
});

/** The plate fee of a line against the plate cost (BE `…Margins.PlateFee`). */
export const priceReviewMarginPlateFeeDtoSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  price: omittedOrNull(z.number()),
  plateCost: omittedOrNull(z.number()),
  zone: omittedOrNull(priceZoneSchema),
  submittedPlateCost: omittedOrNull(z.number()),
  submittedZone: omittedOrNull(priceZoneSchema),
  makings: z.array(priceReviewMakingDtoSchema).default([]),
  makingsChanged: omittedOrNull(z.boolean()),
});

/**
 * BE `QuotePriceReviewMarginsResponse` (`sales-quote-price-approvals:APPROVE`). `figuresAt`: NOW while the review waits,
 * APPROVAL / SUBMISSION once decided. `belowCost` = approving needs a note (400 QUOTE_BELOW_COST_REASON_REQUIRED).
 */
export const priceReviewMarginsDtoSchema = z.object({
  quoteId: z.string(),
  reviewId: omittedOrNull(z.string()),
  revision: z.number().int(),
  outcome: omittedOrNull(z.enum(QUOTE_PRICE_REVIEW_OUTCOMES)),
  figuresAt: tolerantEnum(PRICE_REVIEW_FIGURES_AT),
  ready: z.boolean(),
  belowCost: z.boolean(),
  dueAt: omittedOrNull(z.string()),
  lines: z.array(priceReviewMarginLineDtoSchema).default([]),
  plateFees: z.array(priceReviewMarginPlateFeeDtoSchema).default([]),
});

/** BE `QuoteRequests.PriceApproval` (`POST /quotes/{id}/price-approval`): note ≤ 500, required when below cost. */
export const priceApprovalBodySchema = z.object({
  version: z.number().int(),
  note: z.string().max(500).optional(),
  /** Sales read the note only when true (absent = false, BE `QuoteController.approvePrice`). */
  noteToSales: z.boolean().optional(),
});

/* ── Live price check of a draft (`POST /quotes/price-check`) ────────────────────────────────────────── */

/** BE `PriceCheckRequests.TierRequest`: a further break, `cartonPrice` null when not priced yet. */
export const priceCheckTierRequestSchema = z.object({
  cartons: z.number().int().min(1),
  cartonPrice: z.number().min(0).nullable(),
});

/** BE `PriceCheckRequests.LineRequest`: the line's own break first (`cartons`, `cartonPrice`), up to 20 more. */
export const priceCheckLineRequestSchema = z.object({
  sku: z.string().min(1),
  cartons: z.number().int().min(1),
  cartonPrice: z.number().min(0).nullable(),
  tiers: z.array(priceCheckTierRequestSchema).max(QUOTE_PRICE_CHECK.maxTiers).nullable().optional(),
});

/** BE `PriceCheckRequests.Request`: at most 100 lines. */
export const priceCheckRequestSchema = z.object({
  customerId: z.string().min(1),
  lines: z.array(priceCheckLineRequestSchema).min(1).max(QUOTE_PRICE_CHECK.maxLines),
});

/** BE `PriceCheckResponses.TierResponse`, per carton. `lineNo` counts the request's lines from 1. */
export const priceCheckTierResponseSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int(),
  floorCartonPrice: omittedOrNull(z.number()),
  suggestedCartonPrice: omittedOrNull(z.number()),
  costValidUntil: omittedOrNull(z.string()),
  verdict: priceCheckVerdictSchema,
});

/** BE `PriceCheckResponses.Response`. */
export const priceCheckResponseSchema = z.object({
  customerId: z.string(),
  needsApproval: z.boolean(),
  ready: z.boolean(),
  tiers: z.array(priceCheckTierResponseSchema).default([]),
});

/* ── Requote (`POST /quotes/requotes`) ───────────────────────────────────────────────────────────────── */

/** BE `RequoteRequest`: exactly one of `fromQuoteId` / `fromOrderId`; `requestId` makes a retry return the same draft. */
export const requoteRequestSchema = z.object({
  fromQuoteId: z.string().optional(),
  fromOrderId: z.string().optional(),
  requestId: z.string().min(1),
  /** Defaults to the source's customer. */
  customerId: z.string().optional(),
});

/** A cost request the requote opened for a SKU with no valid cost (BE `RequoteResponse.OpenedCostRequest`). */
export const requoteOpenedCostRequestSchema = z.object({
  id: z.string(),
  sku: z.string(),
  cartons: z.array(z.number().int()).default([]),
  dueAt: omittedOrNull(z.string()),
  status: tolerantEnum(COST_REQUEST_STATUSES),
});

/** A carried-over price now below the floor (BE `RequoteResponse.BelowFloorLine`), per unit. */
export const requoteBelowFloorLineSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int(),
  unitPrice: omittedOrNull(z.number()),
  floorUnitPrice: omittedOrNull(z.number()),
  suggestedUnitPrice: omittedOrNull(z.number()),
});
