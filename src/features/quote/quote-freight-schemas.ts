/**
 * Shipping fee of a quote — the DTO parts of the shipping fee: the delivery address snapshot (VC-7, VC-8) and the fields
 * on the quote and its lines. Jackson `non_null`: a null field is left out, hence `omittedOrNull`. Decision 02/12/2026:
 * the budget estimate (`freight`, `freightBudgetPerCarton`) and the map point of the address are gone.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/**
 * The delivery address snapshot: taken when Sales chose the address; what the customer sees and accepts and what the
 * order gets. A book entry edited or deleted later does not move it.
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
});

/**
 * HOP-DONG-API shipping-fee §3.3 Q2 — the line fields (staff copy; null for the customer and on legacy lines): cartons
 * per planned batch (VC-10) and the surcharge per carton Sales set (VC-2).
 */
export const quoteLineFreightFields = {
  batchCartons: omittedOrNull(z.array(z.number().int())),
  shippingSurchargePerCarton: omittedOrNull(z.number()),
};

/**
 * HOP-DONG-API shipping-fee §3.3 Q2 — the quote fields: the delivery address chosen (VC-7; `deliveryAddressId` turns null
 * when the book entry is deleted, the snapshot stays, §1.7), the warehouse the route is priced from (VC-9), whether the
 * SHIPPING_FEE line is the sum of the surcharges (VC-1 / VC-2).
 */
export const quoteFreightFields = {
  deliveryAddressId: omittedOrNull(z.string()),
  deliveryAddress: omittedOrNull(quoteDeliveryAddressDtoSchema),
  originWarehouseId: omittedOrNull(z.string()),
  originWarehouseName: omittedOrNull(z.string()),
  shippingFeeDerived: z.boolean().default(false),
};
