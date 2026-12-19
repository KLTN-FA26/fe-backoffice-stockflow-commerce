/**
 * The delivery facts of a quote (`QuoteResponse`): the address snapshot and the cartons of each delivery batch. Since the
 * quote is drawn from a costed pricing request (HOP-DONG-API 2026-12-18 §6), both are the request's, read only here.
 * Jackson `non_null`: a null field is left out, hence `omittedOrNull`. Enums the BE may grow are read tolerantly.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** An enum read tolerantly: a value the screen does not know yet reads "UNKNOWN" instead of breaking the page. */
export const tolerantEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.enum(values), z.string().transform((): "UNKNOWN" => "UNKNOWN")]);

/**
 * The delivery address snapshot: taken from the pricing request; what the customer sees and accepts and what the order
 * gets. A book entry edited or deleted later does not move it.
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
  /** One line, as shown (pricing request shape). */
  label: omittedOrNull(z.string()),
});

/** The line field: cartons per planned batch (now also on the customer's copy, §6.7). */
export const quoteLineBatchFields = {
  batchCartons: omittedOrNull(z.array(z.number().int())),
};

/** The quote fields: the address chosen on the request (`deliveryAddressId` null once the book entry is deleted). */
export const quoteDeliveryFields = {
  deliveryAddressId: omittedOrNull(z.string()),
  deliveryAddress: omittedOrNull(quoteDeliveryAddressDtoSchema),
};
