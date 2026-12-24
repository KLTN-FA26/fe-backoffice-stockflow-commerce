import { z } from "zod";

import { PRINT_METHOD_STATUSES } from "@/constants";
import { PRINT_PRODUCT_TYPE_STATUSES } from "@/constants/margin-policy";
import { PLATE_PRICE_CHANGE_ACTIONS } from "@/constants/plate-price";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull, tolerantEnum } from "@/lib/validation/primitives";

// BE `PlatePriceController`; Jackson `non_null` drops null fields, so every nullable is omittedOrNull.

export const platePriceDto = z.object({
  id: z.string(),
  unitPrice: z.number(),
  version: z.number().int(),
  updatedAt: omittedOrNull(z.string()),
  updatedByName: omittedOrNull(z.string()),
});

/** A product type's own price, which replaces the method's general one. */
export const productTypePriceDto = platePriceDto.extend({
  productTypeId: z.string(),
  productTypeName: z.string(),
});

/** `waitingSets`: plate sets with no cost because this method has no price. */
export const platePriceMethodDto = z.object({
  code: z.string(),
  name: z.string(),
  status: tolerantEnum(PRINT_METHOD_STATUSES),
  waitingSets: z.number().int().nonnegative().default(0),
  general: omittedOrNull(platePriceDto),
  byProductType: z.array(productTypePriceDto).default([]),
});

export const platePriceListDto = z.object({
  methods: z.array(platePriceMethodDto),
  productTypes: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        status: tolerantEnum(PRINT_PRODUCT_TYPE_STATUSES),
      }),
    )
    .default([]),
});

export const platePriceChangeDto = z.object({
  id: z.string(),
  action: tolerantEnum(PLATE_PRICE_CHANGE_ACTIONS),
  methodCode: z.string(),
  methodName: omittedOrNull(z.string()),
  productTypeId: omittedOrNull(z.string()),
  productTypeName: omittedOrNull(z.string()),
  unitPriceBefore: omittedOrNull(z.number()),
  unitPriceAfter: omittedOrNull(z.number()),
  note: omittedOrNull(z.string()),
  changedAt: z.string(),
  changedByName: omittedOrNull(z.string()),
});
export const platePriceChangePage = bePageSchema(platePriceChangeDto);
