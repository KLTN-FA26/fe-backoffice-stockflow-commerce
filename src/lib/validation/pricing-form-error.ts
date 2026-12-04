import { PRICING_ERRORS } from "@/constants/labels-pricing-settings";

import { ApiError } from "@/lib/api/error";
import { apiFieldErrors, serverErrorMessage } from "@/lib/api/error-message";

import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

/** Match only known form paths; BE indexed paths use brackets while RHF uses dots. */
export function pricingFormError<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
  error: unknown,
  duplicateField?: FieldPath<T>,
) {
  const fieldErrors = apiFieldErrors(error);
  for (const [path, message] of Object.entries(fieldErrors)) {
    const name = fields.find((field) => field === path.replace(/\[(\d+)\]/g, ".$1"));
    if (name) setError(name, { type: "server", message });
  }
  if (duplicateField && error instanceof ApiError && error.code === "PLATE_FEE_DEFAULT_DUPLICATE") {
    setError(duplicateField, {
      type: "server",
      message: PRICING_ERRORS.PLATE_FEE_DEFAULT_DUPLICATE,
    });
  }
  return serverErrorMessage(error, PRICING_ERRORS);
}
