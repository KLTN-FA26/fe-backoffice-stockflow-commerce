/** Lỗi BE của yêu cầu xin giá / đổi phương án → câu tiếng Việt (HOP-DONG-API §9). */

import {
  PRICING_REQUEST_ERROR_MESSAGES,
  PRICING_REQUEST_FORM_LABELS,
} from "@/constants/labels-pricing-request-form";
import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";

export const pricingErrorMessage = (error: unknown): string =>
  localizedServerErrorMessage(error, {}, undefined, PRICING_REQUEST_ERROR_MESSAGES);

/** Lỗi BE gắn vào ô của form (HOP-DONG-API-L6 §F(1): `belowMoqNote`); mã khác → không ô nào. */
export function pricingFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.code === "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED")
    return { belowMoqNote: PRICING_REQUEST_FORM_LABELS.errors.belowMoqNoteRequired };
  return {};
}
