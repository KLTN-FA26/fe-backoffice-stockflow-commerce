/**
 * Shared shapes of the pricing request contract (HOP-DONG-API §1): people, warehouses and the delivery address.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

export const userRefSchema = z.object({ id: z.string(), name: z.string() });
export const warehouseRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  address: omittedOrNull(z.string()),
});

export const deliveryAddressSchema = z.object({
  addressId: z.string(),
  recipientName: z.string(),
  phone: z.string(),
  line1: z.string(),
  line2: omittedOrNull(z.string()),
  wardCode: z.string(),
  wardName: omittedOrNull(z.string()),
  provinceCode: omittedOrNull(z.string()),
  provinceName: omittedOrNull(z.string()),
  countryCode: z.string(),
  label: z.string(),
});
