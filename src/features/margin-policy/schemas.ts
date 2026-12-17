import { z } from "zod";

import { MARGIN_CHANGE_FIELDS } from "@/constants/margin-policy";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import {
  MARGIN_LAYERS,
  PRICE_ZONES,
  PRINT_PRODUCT_SHAPES,
  PRINT_PRODUCT_TYPE_STATUSES,
} from "./pending-shared";

// BE MarginPolicyService records; Jackson `non_null` drops null fields, so every nullable is omittedOrNull.

/** `DefaultView`: layer (a) and the settings of the cost flow. `costDigestTime` is a `LocalTime` ("08:00[:00]"). */
export const marginDefaultsDto = z.object({
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  suggestedPriceStep: z.number().int(),
  costValidityDays: z.number().int(),
  costExpiryNoticeDays: z.number().int(),
  costDigestTime: z.string().regex(/^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/),
  costRequestDueHours: z.number().int(),
  priceReviewDueHours: z.number().int(),
  version: z.number().int(),
  updatedBy: omittedOrNull(z.string()),
  updatedByName: omittedOrNull(z.string()),
  updatedAt: omittedOrNull(z.string()),
});

/** `TypePairView`. */
export const typePairDto = z.object({
  minMarkupPercent: z.number(),
  targetMarkupPercent: z.number(),
  version: z.number().int(),
});

/** `ProductTypeView`: `pair` null = the type follows the company's pair. */
export const productTypeDto = z.object({
  printProductTypeId: z.string(),
  code: z.string(),
  name: z.string(),
  shape: z.enum(PRINT_PRODUCT_SHAPES),
  status: z.enum(PRINT_PRODUCT_TYPE_STATUSES),
  pair: omittedOrNull(typePairDto),
});

/** `PolicyView`. */
export const marginPolicyDto = z.object({
  defaults: marginDefaultsDto,
  productTypes: z.array(productTypeDto),
});

/** `ChangeView`: one logged change; a pair moves in min/target, any other field in value (digest time in minutes). */
export const marginChangeDto = z.object({
  id: z.string(),
  layer: z.enum(MARGIN_LAYERS),
  printProductTypeId: omittedOrNull(z.string()),
  printProductTypeName: omittedOrNull(z.string()),
  costSheetId: omittedOrNull(z.string()),
  sku: omittedOrNull(z.string()),
  minCartons: omittedOrNull(z.number().int()),
  field: z.enum(MARGIN_CHANGE_FIELDS),
  minBefore: omittedOrNull(z.number()),
  targetBefore: omittedOrNull(z.number()),
  minAfter: omittedOrNull(z.number()),
  targetAfter: omittedOrNull(z.number()),
  valueBefore: omittedOrNull(z.number().int()),
  valueAfter: omittedOrNull(z.number().int()),
  note: omittedOrNull(z.string()),
  changedBy: z.string(),
  changedByName: omittedOrNull(z.string()),
  changedAt: z.string(),
});
export const marginChangePage = bePageSchema(marginChangeDto);

/** `ImpactTier`: a tier whose zone the change moves. */
export const impactTierDto = z.object({
  sku: z.string(),
  cartons: z.number().int(),
  unitPrice: z.number(),
  zoneBefore: z.enum(PRICE_ZONES),
  zoneAfter: z.enum(PRICE_ZONES),
  floorBefore: z.number(),
  floorAfter: z.number(),
  suggestedBefore: z.number(),
  suggestedAfter: z.number(),
});

/** `ImpactView`: counts over every DRAFT quote not sent for review, and up to 50 quotes with the tiers it moves. */
export const marginImpactDto = z.object({
  draftQuotes: z.number().int(),
  tiersNewlyBelowFloor: z.number().int(),
  tiersNoLongerBelowFloor: z.number().int(),
  tiersNewlyBelowSuggested: z.number().int(),
  quotes: z.array(
    z.object({
      quoteId: z.string(),
      quoteNumber: z.string(),
      customerName: omittedOrNull(z.string()),
      salesName: omittedOrNull(z.string()),
      tiers: z.array(impactTierDto),
    }),
  ),
});
