/**
 * Request bodies the quote screens send — strict zod mirrors of the BE DTOs, so a key the BE does not know (or a missing
 * one) fails here, in the test suite, rather than on the server:
 * - `quoteSaveBodySchema`: `QuoteRequests.Create` / `Edit` without `requestId` / `customerId` / `version` (the callers add
 *   them), as extended by HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q1.
 * - `quoteDeliveryAddressInputSchema`: `SaveAddressRequest` of `POST /customers/{customerId}/addresses` (§1.7, VC-7).
 */

import { z } from "zod";

import { ADDRESS_GEO_SOURCE } from "@/constants";
import { QUOTE_BATCHES_MAX, QUOTE_SHIPPING_SURCHARGE_MAX } from "@/constants/labels-quote-shipping";
import { beUuid } from "@/lib/validation/primitives";

const tierBodySchema = z
  .object({ minQuantity: z.number().int().min(1), unitPrice: z.number().int().min(1) })
  .strict();

const lineBodySchema = z
  .object({
    sku: z.string().min(1),
    cartons: z.number().int().min(1),
    tiers: z.array(tierBodySchema).max(20).optional(),
    /** F3 (option B): the price of one carton, whole VND; the BE stores one tier from `cartons`. */
    cartonPrice: z.number().int().min(1).optional(),
    /** VC-10, §1.2: absent → the BE splits evenly. */
    batchCartons: z.array(z.number().int().min(0)).min(1).max(QUOTE_BATCHES_MAX).optional(),
    /** VC-2, §1.6: whole VND 0..10 000 000. */
    shippingSurchargePerCarton: z
      .number()
      .int()
      .min(0)
      .max(QUOTE_SHIPPING_SURCHARGE_MAX)
      .optional(),
  })
  .strict();

/** 4B-3 fee line: only plate fees now — the shipping fee is derived from the surcharges (§1.6, VC-1). */
const feeBodySchema = z
  .object({
    kind: z.literal("PLATE_FEE"),
    sku: z.string().min(1),
    amount: z.number().int().min(0).optional(),
  })
  .strict();

export const quoteSaveBodySchema = z
  .object({
    validUntil: z.string(),
    terms: z.string().max(2000).optional(),
    requestedDeliveryDate: z.string().optional(),
    lines: z.array(lineBodySchema).min(1).max(50),
    fees: z.array(feeBodySchema).max(51),
    plannedDeliveryBatches: z.number().int().min(1).max(QUOTE_BATCHES_MAX),
    deliveryProvinceCode: z.string().max(20).optional(),
    deliveryProvinceName: z.string().max(120).optional(),
    deliveryAddressId: beUuid.optional(),
    originWarehouseId: beUuid.optional(),
  })
  .strict();

/** `SaveAddressRequest`: a VN address, SHIPPING here; the point of a picked Goong suggestion is whole or absent. */
export const quoteDeliveryAddressInputSchema = z
  .object({
    type: z.literal("SHIPPING"),
    recipientName: z.string().min(1).max(200),
    phone: z.string().min(1),
    line1: z.string().min(1).max(255),
    line2: z.string().max(255).optional(),
    wardCode: z.string().min(1).max(20),
    wardName: z.string().min(1).max(120),
    provinceCode: z.string().min(1).max(20),
    provinceName: z.string().min(1).max(120),
    countryCode: z.literal("VN"),
    postalCode: z.string().max(20).optional(),
    defaultAddress: z.boolean(),
    version: z.number().int().min(0).optional(),
    latitude: z.number().min(6).max(24).optional(),
    longitude: z.number().min(102).max(118).optional(),
    geoSource: z.literal(ADDRESS_GEO_SOURCE).optional(),
  })
  .strict();
