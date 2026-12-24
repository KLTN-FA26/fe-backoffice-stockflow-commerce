/** Lỗi BE của yêu cầu xin giá → câu tiếng Việt (HOP-DONG-API §12). */

import {
  PRICING_FEASIBILITY_LABELS,
  PRICING_REQUEST_ERROR_MESSAGES,
  PRICING_REQUEST_FORM_LABELS,
} from "@/constants/labels-pricing-request-form";
import { ApiError } from "@/lib/api/error";
import { localizedServerErrorMessage } from "@/lib/api/error-message";

/**
 * 409 PRICING_REQUEST_NO_WAREHOUSE (ADR-0023: one active warehouse prints every line) names the lines in the way in
 * `details.lines[{lineId, lineNo, sku, methodCode}]`: the sentence names their SKUs, once each (the method's code is the
 * system's own). Without details the code's own sentence stands.
 */
function noWarehouseRefusal(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "PRICING_REQUEST_NO_WAREHOUSE") return null;
  const lines = error.details?.lines;
  if (!Array.isArray(lines)) return null;
  const skus = [
    ...new Set(
      lines
        .map((line: unknown) =>
          typeof line === "object" && line !== null ? (line as { sku?: unknown }).sku : null,
        )
        .filter((sku): sku is string => typeof sku === "string" && sku !== ""),
    ),
  ];
  return skus.length > 0 ? PRICING_FEASIBILITY_LABELS.noWarehouseFor(skus.join(", ")) : null;
}

const E = PRICING_REQUEST_FORM_LABELS.errors;

/**
 * 400 PRICING_REQUEST_BATCHES_INVALID bundles three causes (BE `PricingRequest.create`), told apart by the field it
 * names: `batchCount` (1-20 batches), `deliveryDates` (one per batch, going up, the first the requested date - one
 * code, told apart only by English text, so one neutral sentence), `lines[i].batchCartons` / `batches[k]`
 * (`DeliveryBatchSplit`: the line's batches add up to its cartons, no batch empty). Keys are the form's (`lines.0.x`).
 */
function batchFieldErrors(error: ApiError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of Object.keys(error.fieldErrors ?? {})) {
    const key = field.replace(/\[(\d+)\]/g, ".$1");
    if (key === "batchCount") out[key] = E.batchCount;
    else if (key === "deliveryDates") out[key] = E.datesInvalid;
    else if (/^lines\.\d+\.batchCartons$/.test(key)) out[key] = E.batchSum;
    else if (/^batches\.\d+$/.test(key)) out[key] = E.emptyBatch(Number(key.split(".")[1]) + 1);
  }
  return out;
}

function batchRefusal(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "PRICING_REQUEST_BATCHES_INVALID") return null;
  const first = Object.values(batchFieldErrors(error))[0];
  return first ? `${first}.` : null;
}

export const pricingErrorMessage = (error: unknown): string =>
  noWarehouseRefusal(error) ??
  batchRefusal(error) ??
  localizedServerErrorMessage(error, {}, undefined, PRICING_REQUEST_ERROR_MESSAGES);

/** Lỗi BE gắn vào ô của form (HOP-DONG-API-L6 §F(1): `belowMoqNote`; đợt giao: `batchFieldErrors`); mã khác → không ô nào. */
export function pricingFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.code === "PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED")
    return { belowMoqNote: E.belowMoqNoteRequired };
  if (error instanceof ApiError && error.code === "PRICING_REQUEST_BATCHES_INVALID")
    return batchFieldErrors(error);
  return {};
}
