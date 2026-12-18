/**
 * Shared shapes of the pricing request contract (HOP-DONG-API 18/12 §1): people, warehouses, producers, the delivery
 * address and the locked route. A producer is `null` for a caller without the route permission (Sale).
 */

import { ROUTE_CAUSES } from "@/constants/quote-costing";
import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

export const userRefSchema = z.object({ id: z.string(), name: z.string() });
export const warehouseRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  address: omittedOrNull(z.string()),
});
export const producerRefSchema = warehouseRefSchema;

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

export const routeSchema = z.object({
  routeNo: z.number().int(),
  cause: z.enum(ROUTE_CAUSES),
  warehouse: warehouseRefSchema,
  productionNote: omittedOrNull(z.string()),
  lines: z.array(
    z.object({ lineId: z.string(), sku: z.string(), producer: omittedOrNull(producerRefSchema) }),
  ),
  lockedBy: userRefSchema,
  lockedAt: z.string(),
});

export const routeVersionSchema = z.object({
  routeNo: z.number().int(),
  cause: z.string(),
  warehouseName: z.string(),
  lockedAt: z.string(),
  lockedBy: userRefSchema,
  routeChangeId: omittedOrNull(z.string()),
});
