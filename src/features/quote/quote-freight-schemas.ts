/**
 * Shipping fee of a quote — the DTO parts added by HOP-DONG-API shipping-fee-2026-12-01 §3.3 (Q2): the delivery address
 * snapshot (VC-7, VC-8) and the newest budget estimate of the quote (`freight`, VC-4, VC-2). Jackson `non_null`: a null
 * field is left out, hence `omittedOrNull`. Enums the BE may grow are read tolerantly (unknown → "UNKNOWN").
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** An enum read tolerantly: a value the screen does not know yet reads "UNKNOWN" instead of breaking the page. */
export const tolerantEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.enum(values), z.string().transform((): "UNKNOWN" => "UNKNOWN")]);

export const FREIGHT_ESTIMATE_STATUSES = ["PRICED", "NOT_PRICED"] as const;
export const FREIGHT_ROUTE_KINDS = ["INTRA_PROVINCE", "INTER_PROVINCE", "PROVINCE_ONLY"] as const;
export const FREIGHT_NOT_PRICED_REASONS = [
  "TIMED_OUT",
  "NO_PRICED_VEHICLE",
  "TOO_MANY_CARTONS",
  "NOTHING_ESTIMABLE",
  "NO_VEHICLE_TYPE",
] as const;

export const freightStatusSchema = tolerantEnum(FREIGHT_ESTIMATE_STATUSES);
export const freightRouteKindSchema = tolerantEnum(FREIGHT_ROUTE_KINDS);
export const freightNotPricedReasonSchema = omittedOrNull(tolerantEnum(FREIGHT_NOT_PRICED_REASONS));

/**
 * The delivery address snapshot (HOP-DONG-API §1.7): taken when Sales chose the address; what the customer sees and
 * accepts and what the order gets. A book entry edited or deleted later does not move it.
 */
export const quoteDeliveryAddressDtoSchema = z.object({
  recipientName: omittedOrNull(z.string()),
  phone: omittedOrNull(z.string()),
  line1: z.string(),
  line2: omittedOrNull(z.string()),
  wardCode: omittedOrNull(z.string()),
  wardName: omittedOrNull(z.string()),
  provinceCode: omittedOrNull(z.string()),
  provinceName: omittedOrNull(z.string()),
  countryCode: omittedOrNull(z.string()),
  postalCode: omittedOrNull(z.string()),
  latitude: omittedOrNull(z.number()),
  longitude: omittedOrNull(z.number()),
  geoSource: omittedOrNull(z.string()),
});

/**
 * `QuoteResponse.freight` (staff copy only): the newest BUDGET on-demand estimate of the quote and whether it still
 * matches the offer (§1.8 fingerprint) — a send needs `matchesOffer`. Money is whole VND, `estimatedCost` 4 dp.
 */
export const quoteFreightDtoSchema = z.object({
  estimateId: z.string(),
  matchesOffer: z.boolean(),
  status: freightStatusSchema,
  notPricedReason: freightNotPricedReasonSchema,
  routeKind: omittedOrNull(freightRouteKindSchema),
  contingencyPercent: omittedOrNull(z.number()),
  estimatedCost: omittedOrNull(z.number()),
  budget: omittedOrNull(z.number()),
  suggestedFee: omittedOrNull(z.number()),
  fee: omittedOrNull(z.number()),
  difference: omittedOrNull(z.number()),
  differencePercent: omittedOrNull(z.number()),
  computedAt: omittedOrNull(z.string()),
  computedByName: omittedOrNull(z.string()),
});

/**
 * The address `POST /customers/{customerId}/addresses` answers (BE `CustomerAddressResponse`), read into the shape of the
 * address book options (`CustomerAddressRef`) so the new one is chosen at once.
 */
export const createdCustomerAddressDtoSchema = z.object({
  addressId: z.string(),
  type: z.enum(["SHIPPING", "BILLING"]),
  recipientName: z.string(),
  phone: z.string(),
  line1: z.string(),
  line2: z.string().nullish(),
  wardCode: z.string().nullish(),
  wardName: z.string(),
  provinceCode: z.string().nullish(),
  provinceName: z.string(),
  defaultAddress: z.boolean(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  geoSource: z.string().nullish(),
});

/**
 * HOP-DONG-API shipping-fee §3.3 Q2 — the line fields (staff copy; null for the customer and on legacy lines): cartons
 * per planned batch (VC-10), the surcharge per carton Sales set (VC-2), the budget per carton fixed at the send (VC-11).
 */
export const quoteLineFreightFields = {
  batchCartons: omittedOrNull(z.array(z.number().int())),
  shippingSurchargePerCarton: omittedOrNull(z.number()),
  freightBudgetPerCarton: omittedOrNull(z.number()),
};

/**
 * HOP-DONG-API shipping-fee §3.3 Q2 — the quote fields: the delivery address chosen (VC-7; `deliveryAddressId` turns null
 * when the book entry is deleted, the snapshot stays, §1.7), the warehouse the route is priced from (VC-9), whether the
 * SHIPPING_FEE line is the sum of the surcharges (VC-1 / VC-2) and the newest budget estimate (VC-4, §1.8; staff only).
 */
export const quoteFreightFields = {
  deliveryAddressId: omittedOrNull(z.string()),
  deliveryAddress: omittedOrNull(quoteDeliveryAddressDtoSchema),
  originWarehouseId: omittedOrNull(z.string()),
  originWarehouseName: omittedOrNull(z.string()),
  shippingFeeDerived: z.boolean().default(false),
  freight: omittedOrNull(quoteFreightDtoSchema),
};
