import { z } from "zod";

import { PLATE_PRICE_MESSAGES as M } from "@/constants/labels-plate-price";
import { PLATE_PRICE_LIMITS as N } from "@/constants/plate-price";

/** The dialog's fields; `productTypeId` is only asked for when a product type gets its first price. */
export const platePriceForm = (pickType: boolean) =>
  z.object({
    productTypeId: pickType ? z.string().min(1, M.typeRequired) : z.string(),
    // `MoneyInput` gives plain digits, at most 15 of them.
    unitPrice: z
      .string()
      .regex(/^\d+$/, M.priceRequired)
      .transform(Number)
      .pipe(z.number().int().positive(M.pricePositive)),
    note: z
      .string()
      .trim()
      .max(N.note, M.noteLength)
      .transform((s) => (s === "" ? null : s)),
  });

/** `PUT /plate-prices` body: `productTypeId` null = the method's general price; `version` null = a new price. */
export const platePriceInput = z.object({
  methodCode: z.string(),
  productTypeId: z.string().nullable(),
  unitPrice: z.number().int().positive(),
  version: z.number().int().nonnegative().nullable(),
  note: z.string().nullable(),
});
