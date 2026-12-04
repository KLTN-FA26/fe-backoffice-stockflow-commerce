import { z } from "zod";

import { PRICING_LIMITS } from "@/constants/pricing-settings";
import { PRICE_CHECK_VERDICTS, PRICE_REFERENCE_SOURCES } from "@/constants/statuses";

import { omittedOrNull } from "@/lib/validation/primitives";

export const linePriceCheckInput = z
  .object({
    customerId: z.string().min(1),
    lines: z
      .array(
        z
          .object({
            sku: z.string().min(1),
            cartons: z.number().int().positive(),
            cartonPrice: z.number().nonnegative().nullable(),
          })
          .strict(),
      )
      .min(1)
      .max(PRICING_LIMITS.lines),
  })
  .strict();
export const linePriceCheckDto = z
  .object({
    sku: z.string(),
    cartons: z.number().int(),
    unitsPerCarton: z.number().int(),
    referenceSource: omittedOrNull(z.enum(PRICE_REFERENCE_SOURCES)),
    referenceUnitPrice: omittedOrNull(z.number()),
    referenceCartonPrice: omittedOrNull(z.number()),
    floorUnitPrice: omittedOrNull(z.number()),
    floorCartonPrice: omittedOrNull(z.number()),
    enteredCartonPrice: omittedOrNull(z.number()),
    enteredUnitPrice: omittedOrNull(z.number()),
    cartonPriceDivisible: z.boolean(),
    discountPercent: omittedOrNull(z.number()),
    verdict: z.enum(PRICE_CHECK_VERDICTS),
    needsApproval: z.boolean(),
  })
  .strict();
export const priceCheckDto = z
  .object({
    customerId: z.string(),
    thresholdPercent: z.number(),
    needsApproval: z.boolean(),
    lines: z.array(linePriceCheckDto),
  })
  .strict();
export type PriceCheckLine = z.infer<typeof linePriceCheckDto>;
export type LinePriceCheckInput = z.infer<typeof linePriceCheckInput>;
