/**
 * Request bodies the quote screens send — strict zod mirrors of the BE DTOs, so a key the BE does not know (or a missing
 * one) fails here, in the test suite, rather than on the server:
 * - `quoteSaveBodySchema`: `QuoteRequests.Create` / `Edit` without `requestId` / `customerId` / `version` (the callers add
 *   them), as extended by HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q1.
 * - `quoteDeliveryAddressInputSchema`: `SaveAddressRequest` of `POST /customers/{customerId}/addresses` (§1.7, VC-7).
 */

import { z } from "zod";

import { ADDRESS_GEO_SOURCE } from "@/constants";
import {
  CARTON_SURCHARGE_MAX,
  CARTON_SURCHARGE_REASON_MAX,
  PLATE_FEE_TAX_RATE_LIMIT,
} from "@/constants/labels-quote-pricing";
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
    /** Flow audit 2026-12-03 §6: báo giá bổ sung — dòng đơn mà dòng này giữ / đổi; vắng = dòng thêm. */
    amendsOrderLineId: beUuid.optional(),
    /**
     * Pricing plan §4: surcharge per carton the customer pays, whole VND 1..10 000 000, always with its reason. 0 (no
     * reason) only on a supplementary line amending an order line: it removes the surcharge agreed (omitted keeps it).
     */
    cartonSurchargePerCarton: z.number().int().min(0).max(CARTON_SURCHARGE_MAX).optional(),
    cartonSurchargeReason: z.string().min(1).max(CARTON_SURCHARGE_REASON_MAX).optional(),
  })
  .strict()
  .refine(
    (line) =>
      line.cartonSurchargePerCarton === 0
        ? line.amendsOrderLineId != null && line.cartonSurchargeReason == null
        : (line.cartonSurchargePerCarton == null) === (line.cartonSurchargeReason == null),
    {
      path: ["cartonSurchargeReason"],
    },
  );

/** 4B-3 fee line: only plate fees now — the shipping fee is derived from the surcharges (§1.6, VC-1). */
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
    requestedDeliveryDate: z.string().optional(),
    lines: z.array(lineBodySchema).min(1).max(50),
    fees: z.array(feeBodySchema).max(51),
    plannedDeliveryBatches: z.number().int().min(1).max(QUOTE_BATCHES_MAX),
    deliveryProvinceCode: z.string().max(20).optional(),
    deliveryProvinceName: z.string().max(120).optional(),
    deliveryAddressId: beUuid.optional(),
    originWarehouseId: beUuid.optional(),
    /** Flow audit 2026-12-03 §2: bắt buộc khi lập; khi sửa chỉ để gắn dự án cho nháp cũ (vắng = giữ dự án của báo giá). */
    projectId: beUuid.optional(),
    /** §6: báo giá bổ sung — dòng đơn bỏ khi khách chấp nhận (`Edit.removedOrderLineIds`, ≤ 50). */
    removedOrderLineIds: z.array(beUuid).max(50).optional(),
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
