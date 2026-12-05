/**
 * Hint beside the quote's "Kho dự kiến xuất" (owner decision 2026-12-06, BE `QuoteWarehouseAvailabilityController`): per
 * active warehouse, the cartons it could promise for the quote's lines and whether its projected free room takes what it
 * lacks — the figures of the order's own shipping-warehouse options, since the order ships from the quote's warehouse
 * unless Sales change it. A hint, not a promise: nothing is held.
 *
 * DTO only, parsed ONCE in `warehouse-availability-api.ts`. BE drops null fields (`non_null`) → `.nullish()`; the m³
 * figures come only to a `warehouse-capacity:READ` holder, the two warnings always.
 */

import { z } from "zod";

const cartonCount = z.number().int().nonnegative();
const volumeM3 = z.number().nullish();

/** BE `LineAvailability`: what a line asks and what the warehouse could promise (`lineId` absent for a draft's lines). */
export const quoteWarehouseLineSchema = z.object({
  lineId: z.string().nullish(),
  sku: z.string(),
  cartons: cartonCount,
  availableCartons: cartonCount,
});

/** BE `ShippingWarehouseService.Option`. */
export const quoteWarehouseOptionSchema = z.object({
  warehouseId: z.string(),
  warehouseCode: z.string(),
  warehouseName: z.string(),
  holdsEveryLine: z.boolean(),
  availableCartons: cartonCount,
  lines: z.array(quoteWarehouseLineSchema).default([]),
  projectedFreeM3: volumeM3,
  pendingM3: volumeM3,
  freeIfAllApprovedM3: volumeM3,
  neededM3: volumeM3,
  exceedsProjected: z.boolean().default(false),
  exceedsIfAllApproved: z.boolean().default(false),
});

const warehouseRefSchema = z.object({
  warehouseId: z.string(),
  warehouseCode: z.string(),
  warehouseName: z.string(),
});

/** BE `QuoteWarehouseAvailability.Availability`; `quoteId` / `originWarehouse` absent for a draft's lines. */
export const quoteWarehouseAvailabilitySchema = z.object({
  quoteId: z.string().nullish(),
  originWarehouse: warehouseRefSchema.nullish(),
  warehouses: z.array(quoteWarehouseOptionSchema).default([]),
});

/** BE `LinesRequest`: 1..50 lines, cartons 1..3000 (`@Size`, `@Min`, `@Max`). */
export const quoteWarehouseAvailabilityInputSchema = z.object({
  lines: z
    .array(z.object({ sku: z.string().min(1), cartons: z.number().int().min(1).max(3000) }))
    .min(1)
    .max(50),
});

export type QuoteWarehouseOption = z.infer<typeof quoteWarehouseOptionSchema>;
export type QuoteWarehouseAvailability = z.infer<typeof quoteWarehouseAvailabilitySchema>;
export type QuoteWarehouseAvailabilityInput = z.infer<typeof quoteWarehouseAvailabilityInputSchema>;
