import { SETTINGS_ERRORS } from "@/constants/labels-settings";

import { apiFieldErrors, serverErrorMessage } from "@/lib/api/error-message";

import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

/** Match only known form paths; BE indexed paths use brackets while RHF uses dots. */
export function pricingFormError<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
  error: unknown,
) {
  const fieldErrors = apiFieldErrors(error);
  for (const [path, message] of Object.entries(fieldErrors)) {
    const name = fields.find((field) => field === path.replace(/\[(\d+)\]/g, ".$1"));
    if (name) setError(name, { type: "server", message });
  }
  return serverErrorMessage(error, SETTINGS_ERRORS);
}
