import { MARGIN_POLICY_ERRORS, MARGIN_POLICY_REFUSALS } from "@/constants/labels-margin-policy";

import {
  apiFieldErrors,
  localizedFieldMessage,
  localizedServerErrorMessage,
} from "@/lib/api/error-message";

import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

/**
 * A refusal of the margin policy: MARGIN_POLICY_INVALID names the request field at fault (`PricingRefusals`), which is
 * the form field of the same name; the message under the form is
 * Vietnamese: the BE's English refusals are said by `MARGIN_POLICY_REFUSALS`.
 */
export function marginFormError<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
  error: unknown,
): string {
  for (const [path, message] of Object.entries(apiFieldErrors(error))) {
    const name = fields.find((field) => field === path);
    if (name)
      setError(name, {
        type: "server",
        message: localizedFieldMessage(message, MARGIN_POLICY_REFUSALS.MARGIN_POLICY_INVALID),
      });
  }
  return localizedServerErrorMessage(
    error,
    MARGIN_POLICY_ERRORS,
    undefined,
    MARGIN_POLICY_REFUSALS,
  );
}

export const marginErrorMessage = (error: unknown) =>
  localizedServerErrorMessage(error, MARGIN_POLICY_ERRORS, undefined, MARGIN_POLICY_REFUSALS);
