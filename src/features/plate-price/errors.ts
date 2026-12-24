import {
  PLATE_PRICE_ERRORS,
  PLATE_PRICE_MESSAGES,
  PLATE_PRICE_REFUSALS,
} from "@/constants/labels-plate-price";

import {
  apiFieldErrors,
  localizedFieldMessage,
  localizedServerErrorMessage,
} from "@/lib/api/error-message";

import type { UseFormSetError } from "react-hook-form";
import type { PlatePriceForm } from "./types";

const FALLBACK = {
  productTypeId: PLATE_PRICE_MESSAGES.typeRequired,
  unitPrice: PLATE_PRICE_MESSAGES.pricePositive,
  note: PLATE_PRICE_MESSAGES.noteLength,
} as const;

export const platePriceErrorMessage = (error: unknown) =>
  localizedServerErrorMessage(error, PLATE_PRICE_ERRORS, undefined, PLATE_PRICE_REFUSALS);

/** PLATE_PRICE_INVALID names the field at fault; the sentence under the form is Vietnamese. */
export function platePriceFormError(
  setError: UseFormSetError<PlatePriceForm>,
  error: unknown,
): string {
  for (const [path, message] of Object.entries(apiFieldErrors(error)))
    if (path === "productTypeId" || path === "unitPrice" || path === "note")
      setError(path, { type: "server", message: localizedFieldMessage(message, FALLBACK[path]) });
  return platePriceErrorMessage(error);
}
