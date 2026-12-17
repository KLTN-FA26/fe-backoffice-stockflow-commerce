/**
 * "So với bản trước" of a quote line (C13; BE `SkuComparisonController GET /quotes/lines/print-comparison?sku=`,
 * `SkuComparisonService.SalesComparison`, `sales-quotes:READ`): a revised SKU beside the SKU of the design it revises,
 * print only — Sales' record has no field that could carry a cost (BR-Q31). `parent` null: the SKU revises nothing and
 * the screen shows no block.
 */

import { z } from "zod";

import { PLATE_SET_STATUSES } from "@/constants/quote-costing";

import { omittedOrNull } from "@/lib/validation/primitives";

import { tolerantEnum } from "./quote-freight-schemas";

/** BE `PrintComparison.Difference`. */
export const PRINT_DIFFERENCES = [
  "METHOD",
  "LAYOUT",
  "COLOUR_COUNT",
  "PLATE_COUNT",
  "INKS",
] as const;

/** BE `SkuComparisonService.InkView`. */
const inkViewSchema = z.object({
  hex: omittedOrNull(z.string()),
  name: omittedOrNull(z.string()),
  ref: omittedOrNull(z.string()),
  white: z.boolean().default(false),
  spot: z.boolean().default(false),
  special: z.boolean().default(false),
});

/** BE `PrintView`: from the approved design; null fields when the design is not readable. */
const printViewSchema = z.object({
  methodCode: omittedOrNull(z.string()),
  methodName: omittedOrNull(z.string()),
  layout: omittedOrNull(z.string()),
  colourCount: omittedOrNull(z.number().int()),
  plateCount: omittedOrNull(z.number().int()),
  inks: omittedOrNull(z.array(inkViewSchema)),
});

/** BE `SkuSide`. */
const skuSideSchema = z.object({
  customerSkuId: z.string(),
  sku: z.string(),
  name: omittedOrNull(z.string()),
  status: omittedOrNull(z.string()),
  print: omittedOrNull(printViewSchema),
});

/** BE `SalesPlateSetSide`: a plate set the previous SKU printed with, without its cost. */
const salesPlateSetSideSchema = z.object({
  id: z.string(),
  status: tolerantEnum(PLATE_SET_STATUSES),
  expired: z.boolean(),
  plateReuse: omittedOrNull(z.string()),
  plateCount: z.number().int(),
  holderName: omittedOrNull(z.string()),
  lastUsedOn: omittedOrNull(z.string()),
  unitsPrinted: z.number(),
  keepUntil: omittedOrNull(z.string()),
});

/** BE `SalesComparison`. */
export const salesComparisonSchema = z.object({
  current: skuSideSchema,
  parent: omittedOrNull(skuSideSchema),
  parentPlateSets: z.array(salesPlateSetSideSchema).default([]),
  differences: z.array(tolerantEnum(PRINT_DIFFERENCES)).default([]),
});

export type SalesComparison = z.infer<typeof salesComparisonSchema>;
export type PrintDifference = (typeof PRINT_DIFFERENCES)[number];
