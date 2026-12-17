import { MARGIN_POLICY_ERRORS } from "@/constants/labels-margin-policy";

import { apiFieldErrors, serverErrorMessage } from "@/lib/api/error-message";

import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

/**
 * A refusal of the margin policy: MARGIN_POLICY_INVALID names the request field at fault (`PricingRefusals`), which is
 * the form field of the same name; the message under the form is the BE's own, OPTIMISTIC_LOCK excepted.
 */
export function marginFormError<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
  error: unknown,
): string {
  for (const [path, message] of Object.entries(apiFieldErrors(error))) {
    const name = fields.find((field) => field === path);
    if (name) setError(name, { type: "server", message });
  }
  return serverErrorMessage(error, MARGIN_POLICY_ERRORS);
}

export const marginErrorMessage = (error: unknown) =>
  serverErrorMessage(error, MARGIN_POLICY_ERRORS);
