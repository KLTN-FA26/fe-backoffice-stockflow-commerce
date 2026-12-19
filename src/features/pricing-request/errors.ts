/** Lỗi BE của yêu cầu xin giá / đổi phương án → câu tiếng Việt (HOP-DONG-API §9). */

import {
  PRICING_REQUEST_ERROR_MESSAGES,
  PRICING_REQUEST_FORM_LABELS,
  ROUTE_CHANGE_NOT_ALLOWED_REASONS,
} from "@/constants/labels-pricing-request-form";
import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";

/**
 * 409 ROUTE_CHANGE_NOT_ALLOWED names why in `details.reason` (NOT_COSTED / ALREADY_OPEN / NOTHING_CHANGES / STATE, BE
 * checked live 19/12): each has its own sentence, an unknown reason keeps the code's.
 */
function routeChangeRefusal(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "ROUTE_CHANGE_NOT_ALLOWED") return null;
  const reason = error.details?.reason;
  return typeof reason === "string" ? (ROUTE_CHANGE_NOT_ALLOWED_REASONS[reason] ?? null) : null;
}

export const pricingErrorMessage = (error: unknown): string =>
  routeChangeRefusal(error) ??
  localizedServerErrorMessage(error, {}, undefined, PRICING_REQUEST_ERROR_MESSAGES);

/** Lỗi BE gắn vào ô của form (HOP-DONG-API-L6 §F(1): `belowMoqNote`); mã khác → không ô nào. */
export function pricingFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.code === "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED")
    return { belowMoqNote: PRICING_REQUEST_FORM_LABELS.errors.belowMoqNoteRequired };
  return {};
}
