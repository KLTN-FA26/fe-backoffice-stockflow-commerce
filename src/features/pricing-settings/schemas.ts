import { z } from "zod";

import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";
import { PRICING_LIMITS as N } from "@/constants/pricing-settings";
import { PLATE_CHANGE_ACTIONS } from "@/constants/statuses";

import { bePageSchema } from "@/lib/api/page-schema";
import {
  moneyText,
  nullablePercentText,
  numericText,
  pricingMoney,
  pricingPercent,
  settingNote,
} from "@/lib/validation/pricing";
import { omittedOrNull } from "@/lib/validation/primitives";

export const thresholdDto = z
  .object({
    thresholdPercent: z.number(),
    version: z.number().int(),
    updatedAt: omittedOrNull(z.string()),
    updatedByName: omittedOrNull(z.string()),
  })
  .strict();
export const thresholdInput = z
  .object({
    version: z.number().int().nonnegative(),
    thresholdPercent: pricingPercent,
    note: settingNote.min(1, M.noteRequired),
  })
  .strict();
export const thresholdForm = z.object({
  thresholdPercent: numericText.pipe(pricingPercent),
  note: settingNote.min(1, M.noteRequired),
});
export const thresholdChangeDto = z
  .object({
    id: z.string(),
    changedAt: z.string(),
    changedById: z.string(),
    changedByName: z.string(),
    thresholdBefore: z.number(),
    thresholdAfter: z.number(),
    note: omittedOrNull(z.string()),
  })
  .strict();
export const thresholdChangePage = bePageSchema(thresholdChangeDto).strict();
export const plateFeeDto = z
  .object({
    id: z.string(),
    productId: omittedOrNull(z.string()),
    productCode: omittedOrNull(z.string()),
    productName: omittedOrNull(z.string()),
    colourCount: omittedOrNull(z.number().int()),
    amount: z.number(),
    taxRatePercent: omittedOrNull(z.number()),
    version: z.number().int(),
    updatedAt: z.string(),
    updatedByName: omittedOrNull(z.string()),
  })
  .strict();
// PricingSettingRequests / PlateFeeDefaultService: immutable (productId, colourCount) key on update.
export const plateCreateInput = z
  .object({
    productId: z.string().nullable(),
    colourCount: z.number().int(M.colours).min(1, M.colours).max(N.colours, M.colours).nullable(),
    amount: pricingMoney,
    taxRatePercent: pricingPercent.nullable(),
    note: settingNote,
  })
  .strict();
export const plateUpdateInput = plateCreateInput
  .omit({ productId: true, colourCount: true })
  .extend({ version: z.number().int().nonnegative() })
  .strict();
export const plateForm = z.object({
  productId: z.string(),
  colourCount: z.union([
    z.literal("").transform(() => null),
    numericText.pipe(z.number().int(M.colours).min(1, M.colours).max(N.colours, M.colours)),
  ]),
  amount: moneyText,
  taxRatePercent: nullablePercentText,
  note: settingNote,
});
export const plateChangeDto = z
  .object({
    id: z.string(),
    plateFeeDefaultId: z.string(),
    action: z.enum(PLATE_CHANGE_ACTIONS),
    productId: omittedOrNull(z.string()),
    colourCount: omittedOrNull(z.number()),
    amountBefore: omittedOrNull(z.number()),
    amountAfter: omittedOrNull(z.number()),
    taxRateBefore: omittedOrNull(z.number()),
    taxRateAfter: omittedOrNull(z.number()),
    changedAt: z.string(),
    changedById: z.string(),
    changedByName: z.string(),
    note: omittedOrNull(z.string()),
  })
  .strict();
export const plateChangePage = bePageSchema(plateChangeDto).strict();
export const plateLookupDto = z
  .object({
    sku: z.string(),
    productId: omittedOrNull(z.string()),
    colourCount: omittedOrNull(z.number()),
    defaultId: omittedOrNull(z.string()),
    amount: omittedOrNull(z.number()),
    taxRatePercent: z.number(),
    taxRateFromDefault: z.boolean(),
  })
  .strict();
