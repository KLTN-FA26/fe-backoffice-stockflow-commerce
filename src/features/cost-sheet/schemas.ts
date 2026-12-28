/**
 * Cost sheets — DTO schemas, one per BE record (`CostSheetService.SheetView` and the records it carries,
 * `CostSheetShortcuts.ExpiringView` / `CopyCandidate`). Money is whole VND, markups and margins percent (25 = 25 %),
 * dates `YYYY-MM-DD` (Vietnam day), instants ISO. The BE leaves null fields out of the JSON (`non_null`), so every
 * nullable field is `nullish`.
 *
 * Since 18/12/2026 a cost is entered per pricing request, one unit cost per line, freight included (HOP-DONG-API §4.4):
 * a new sheet carries ONE break `{minCartons: 1, unitCost}` and names its request; an old per-SKU sheet may carry
 * several and be `CLOSED`. Both parse, so a historic sheet still opens read-only. `origin` is a string: the request's
 * costs add REUSED to the per-SKU origins; an origin the screen does not know shows as its code.
 */

import { COST_SHEET_STATES, COST_SHEET_STATUSES, MARGIN_LAYERS } from "@/constants/quote-costing";
import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

export const costSheetStateSchema = z.enum(COST_SHEET_STATES);
export const marginLayerSchema = z.enum(MARGIN_LAYERS);

/** `BandView`: the break's band worked out now — floor and suggested price, both margins on the price, the layer. */
export const bandDtoSchema = z.object({
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  floorUnitPrice: z.number(),
  suggestedUnitPrice: z.number(),
  floorMarginOnPrice: z.number(),
  suggestedMarginOnPrice: z.number(),
  layer: marginLayerSchema,
});

export const breakDtoSchema = z.object({
  minCartons: z.number().int(),
  unitCost: z.number(),
  band: bandDtoSchema,
});

export const breakPairDtoSchema = z.object({
  minCartons: z.number().int(),
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
});

/** `OverrideView`: the sheet's own band (layer SKU), with its reason. `version` is the band's, not the sheet's. */
export const overrideDtoSchema = z.object({
  id: z.string(),
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  breaks: z.array(breakPairDtoSchema),
  reason: z.string().nullish(),
  setBy: z.string().nullish(),
  setByName: z.string().nullish(),
  setAt: z.string(),
  keptFromOverrideId: z.string().nullish(),
  version: z.number().int(),
});

/** `HistoryEntry`: COST (ENTERED / EXTENDED / COPIED_FROM_PARENT / SUPERSEDED) or BAND (SET / REMOVED). */
export const historyEntryDtoSchema = z.object({
  kind: z.string(),
  action: z.string(),
  minCartons: z.number().int().nullish(),
  minBefore: z.number().nullish(),
  targetBefore: z.number().nullish(),
  minAfter: z.number().nullish(),
  targetAfter: z.number().nullish(),
  by: z.string().nullish(),
  byName: z.string().nullish(),
  at: z.string(),
  note: z.string().nullish(),
});

/** `product :: api PrintProductTypeSummary`. */
export const productTypeDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shape: z.string().nullish(),
  sortOrder: z.number().int(),
  status: z.string(),
});

export const costSheetDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  customerSkuId: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  productType: productTypeDtoSchema.nullish(),
  status: z.enum(COST_SHEET_STATUSES),
  state: costSheetStateSchema,
  origin: z.string(),
  pricingRequestId: z.string().nullish(),
  pricingRequestNumber: z.string().nullish(),
  /** REUSED / EXTENDED: the sheet it came from and the request that sheet costed (null for an old per-SKU sheet). */
  sourceSheet: z
    .object({
      id: z.string(),
      sku: z.string().nullish(),
      pricingRequestId: z.string().nullish(),
      pricingRequestNumber: z.string().nullish(),
    })
    .nullish(),
  validFrom: z.string(),
  validUntil: z.string(),
  breaks: z.array(breakDtoSchema),
  override: overrideDtoSchema.nullish(),
  enteredBy: z.string().nullish(),
  enteredByName: z.string().nullish(),
  enteredAt: z.string(),
  note: z.string().nullish(),
  version: z.number().int(),
  /** Filled by the detail only; the list sends `[]`. */
  history: z.array(historyEntryDtoSchema).default([]),
});

export const costSheetPageDtoSchema = bePageSchema(costSheetDtoSchema);

/** `CostSheetShortcuts.BreakView`: a break without its band. */
export const plainBreakDtoSchema = z.object({ minCartons: z.number().int(), unitCost: z.number() });

/** `ExpiringView` (`GET /cost-sheets/expiring`): in-use SKUs first. */
export const expiringSheetDtoSchema = z.object({
  sheetId: z.string(),
  sku: z.string(),
  customerSkuId: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  validUntil: z.string(),
  daysLeft: z.number().int(),
  inUse: z.boolean(),
  ownBand: z.boolean(),
  pricingRequestId: z.string().nullish(),
  pricingRequestNumber: z.string().nullish(),
  version: z.number().int(),
});

/**
 * `CopyCandidate` (§4.4): a sheet in force of the SKU, of the SKU its design revises, or of any SKU drawn on the same
 * variant. Only the SKU's own is the "Lần trước" of a cost entry (`lastCostOf`).
 */
export const copyCandidateDtoSchema = z.object({
  sheetId: z.string(),
  sku: z.string(),
  customerSkuId: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  revisedBy: z.boolean(),
  sameCustomer: z.boolean(),
  state: costSheetStateSchema,
  validFrom: z.string(),
  validUntil: z.string(),
  breaks: z.array(plainBreakDtoSchema),
});

/** `/print-product-types` (only for the type filter's options; `product-print-methods:READ`). */
export const printProductTypeOptionSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.string(),
});
