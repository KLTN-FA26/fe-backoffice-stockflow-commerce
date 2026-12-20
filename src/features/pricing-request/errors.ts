/** Lỗi BE của yêu cầu xin giá → câu tiếng Việt (HOP-DONG-API §12). */

import {
  PRICING_FEASIBILITY_LABELS,
  PRICING_REQUEST_ERROR_MESSAGES,
  PRICING_REQUEST_FORM_LABELS,
} from "@/constants/labels-pricing-request-form";
import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";

/**
 * 409 PRICING_REQUEST_NO_PRODUCER (§3.1) names the lines in `details.lines[{lineId, lineNo, sku, methodCode}]`: the
 * sentence names their print methods, once each. Without details the code's own sentence stands.
 */
function noProducerRefusal(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "PRICING_REQUEST_NO_PRODUCER") return null;
  const lines = error.details?.lines;
  if (!Array.isArray(lines)) return null;
  const methods = [
    ...new Set(
      lines
        .map((line: unknown) =>
          typeof line === "object" && line !== null
            ? (line as { methodCode?: unknown }).methodCode
            : null,
        )
        .filter((code): code is string => typeof code === "string" && code !== ""),
    ),
  ];
  return methods.length > 0 ? PRICING_FEASIBILITY_LABELS.noProducerFor(methods.join(", ")) : null;
}

export const pricingErrorMessage = (error: unknown): string =>
  noProducerRefusal(error) ??
  localizedServerErrorMessage(error, {}, undefined, PRICING_REQUEST_ERROR_MESSAGES);

/** Lỗi BE gắn vào ô của form (HOP-DONG-API-L6 §F(1): `belowMoqNote`); mã khác → không ô nào. */
export function pricingFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.code === "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED")
    return { belowMoqNote: PRICING_REQUEST_FORM_LABELS.errors.belowMoqNoteRequired };
  return {};
}
