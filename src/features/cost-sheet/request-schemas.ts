/**
 * Cost requests ("Chờ giá vốn") and the comparison with the previous SKU — DTO schemas, one per BE record
 * (`CostRequestService.RequestView`, `CostSheetShortcuts.QuoteRequestEntry`, `SkuComparisonService.CostComparison`).
 * A request carries no cost: Sales read it too.
 */

import {
  COST_REQUEST_STATUSES,
  COST_REQUEST_CANCEL_KINDS,
  COST_REQUEST_SOURCE_KINDS,
  PLATE_SET_STATUSES,
} from "@/constants/quote-costing";
import { COST_SHEET_ORIGINS, COST_SHEET_STATUSES, PRINT_DIFFERENCES } from "./local-constants";
import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import { costSheetStateSchema, plainBreakDtoSchema } from "./schemas";

export const costRequestStatusSchema = z.enum(COST_REQUEST_STATUSES);

export const costRequestSourceDtoSchema = z.object({
  id: z.string(),
  kind: z.enum(COST_REQUEST_SOURCE_KINDS),
  quoteRequestId: z.string().nullish(),
  quoteId: z.string().nullish(),
  cartons: z.array(z.number().int()),
  requestedBy: z.string().nullish(),
  requestedByName: z.string().nullish(),
  requestedAt: z.string(),
  withdrawnAt: z.string().nullish(),
});

/** `RequestView`: `cartons` = what its live sources ask; `missingCartons` = what the sheet in force does not price. */
export const costRequestDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  customerSkuId: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  cartons: z.array(z.number().int()),
  missingCartons: z.array(z.number().int()),
  /** "Bản sửa của <SKU>": the SKU of the design this one revises. */
  revisionOf: z.object({ customerSkuId: z.string(), sku: z.string() }).nullish(),
  sources: z.array(costRequestSourceDtoSchema),
  openedAt: z.string(),
  dueAt: z.string(),
  overdue: z.boolean(),
  status: costRequestStatusSchema,
  fulfilledAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  cancelKind: z.enum(COST_REQUEST_CANCEL_KINDS).nullish(),
  cancelReason: z.string().nullish(),
  version: z.number().int(),
});

export const costRequestPageDtoSchema = bePageSchema(costRequestDtoSchema);

/** `SheetSummary`: a SKU's sheet beside the quote request. */
export const sheetSummaryDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  status: z.enum(COST_SHEET_STATUSES),
  state: costSheetStateSchema,
  origin: z.enum(COST_SHEET_ORIGINS),
  validFrom: z.string(),
  validUntil: z.string(),
  breaks: z.array(plainBreakDtoSchema),
  version: z.number().int(),
});

/** `QuoteRequestEntry`: one SKU of a quote request, saved by its own `POST /cost-sheets`. */
export const quoteRequestEntryDtoSchema = z.object({
  request: costRequestDtoSchema,
  currentSheet: sheetSummaryDtoSchema.nullish(),
  revisionOfSheet: sheetSummaryDtoSchema.nullish(),
});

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
