/**
 * The comparison with the previous SKU (`SkuComparisonService.CostComparison`) — DTO schemas. The cost request queue it
 * once sat beside is gone (HOP-DONG-API §6.8).
 */

import {
  COST_SHEET_STATUSES,
  PLATE_SET_STATUSES,
  PRINT_DIFFERENCES,
} from "@/constants/quote-costing";
import { z } from "zod";

import { plainBreakDtoSchema } from "./schemas";

const inkDtoSchema = z.object({
  hex: z.string().nullish(),
  name: z.string().nullish(),
  ref: z.string().nullish(),
  white: z.boolean(),
  spot: z.boolean(),
  special: z.boolean(),
});

const printDtoSchema = z.object({
  methodCode: z.string().nullish(),
  methodName: z.string().nullish(),
  layout: z.string().nullish(),
  modelKind: z.string().nullish(),
  colourCount: z.number().int().nullish(),
  plateCount: z.number().int().nullish(),
  inks: z.array(inkDtoSchema).nullish(),
});

export const skuSideDtoSchema = z.object({
  customerSkuId: z.string(),
  sku: z.string(),
  name: z.string().nullish(),
  status: z.string().nullish(),
  print: printDtoSchema.nullish(),
});

const plateSetSideDtoSchema = z.object({
  id: z.string(),
  status: z.enum(PLATE_SET_STATUSES),
  expired: z.boolean(),
  plateReuse: z.string().nullish(),
  plateCount: z.number().int(),
  holderName: z.string().nullish(),
  lastUsedOn: z.string().nullish(),
  unitsPrinted: z.number().int(),
  keepUntil: z.string().nullish(),
  cost: z.number().nullish(),
});

/** `CostComparison`: `parent` null → the SKU revises nothing and the block is not shown. */
export const costComparisonDtoSchema = z.object({
  current: skuSideDtoSchema,
  parent: skuSideDtoSchema.nullish(),
  parentLastCostSheet: z
    .object({
      id: z.string(),
      status: z.enum(COST_SHEET_STATUSES),
      validFrom: z.string(),
      validUntil: z.string(),
      breaks: z.array(plainBreakDtoSchema),
    })
    .nullish(),
  parentPlateSets: z.array(plateSetSideDtoSchema).default([]),
  differences: z.array(z.enum(PRINT_DIFFERENCES)).default([]),
});
