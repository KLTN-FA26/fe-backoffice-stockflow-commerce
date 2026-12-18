/**
 * Request bodies the quote form sends — strict zod mirrors of the BE DTOs, so a key the BE does not know (or a missing
 * one) fails here, in the test suite, rather than on the server: `quoteSaveBodySchema` is EditQuote (HOP-DONG-API
 * 2026-12-18 §6.2) without `version` (the caller adds it).
 */

import { z } from "zod";

import {
  CARTON_SURCHARGE_MAX,
  CARTON_SURCHARGE_REASON_MAX,
  PLATE_FEE_TAX_RATE_LIMIT,
} from "@/constants/labels-quote-pricing";

const lineBodySchema = z
  .object({
    lineId: z.string().min(1),
    /** F3: the price of one carton, whole VND, divisible by the units per carton (400 QUOTE_CARTON_PRICE_NOT_DIVISIBLE). */
    cartonPrice: z.number().int().min(1),
    /**
     * Pricing plan §4: "Phụ phí" per carton, whole VND 1..10 000 000, always with its reason. 0 (no reason) only on a
     * supplementary line amending an order line: it removes the surcharge agreed (omitted keeps it).
     */
    cartonSurchargePerCarton: z.number().int().min(0).max(CARTON_SURCHARGE_MAX).optional(),
    cartonSurchargeReason: z.string().min(1).max(CARTON_SURCHARGE_REASON_MAX).optional(),
  })
  .strict()
  .refine(
    (line) =>
      line.cartonSurchargePerCarton === 0
        ? line.cartonSurchargeReason == null
        : (line.cartonSurchargePerCarton == null) === (line.cartonSurchargeReason == null),
    { path: ["cartonSurchargeReason"] },
  );

/** 4B-3 fee line: PLATE_FEE only (no SHIPPING_FEE on a new quote). */
const feeBodySchema = z
  .object({
    kind: z.literal("PLATE_FEE"),
    sku: z.string().min(1),
    amount: z.number().int().min(0).optional(),
    /** Pricing plan §3: the plate fee's own VAT percent, 0 up to (not incl.) 100, two decimals; omitted = the default's. */
    taxRate: z.number().min(0).lt(PLATE_FEE_TAX_RATE_LIMIT).multipleOf(0.01).optional(),
  })
  .strict();

export const quoteSaveBodySchema = z
  .object({
    validUntil: z.string(),
    terms: z.string().max(2000).optional(),
    lines: z.array(lineBodySchema).min(1).max(50),
    fees: z.array(feeBodySchema).max(51),
    /** §6: báo giá bổ sung — dòng đơn bỏ khi khách chấp nhận (`Edit.removedOrderLineIds`, ≤ 50). */
    removedOrderLineIds: z.array(z.string().min(1)).max(50).optional(),
  })
  .strict();
