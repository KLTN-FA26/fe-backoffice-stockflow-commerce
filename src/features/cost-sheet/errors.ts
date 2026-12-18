/**
 * Errors of the cost flow. The BE throws its refusals here with an English sentence and no bundle key, so
 * `GlobalExceptionHandler` passes that English through (seen live: "Cost sheet <uuid> was already replaced"): a BE
 * message is shown only when it is Vietnamese, else the code's sentence (`COST_ERROR_MESSAGES`); stale answers always say
 * the screen reloaded (`COST_STALE_MESSAGES`). `COST_SHEET_SUPERSEDED` carries `details.activeSheetId`, the sheet in force to open instead.
 * The costing step's refusals (PRICING_COSTS_INCOMPLETE, PRICING_REQUEST_STATE_INVALID, …) share the same tables.
 */

import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { COST_ERROR_MESSAGES, COST_STALE_MESSAGES } from "@/constants/labels-cost-sheet";
import { localizedFieldMessage, localizedServerErrorMessage } from "@/lib/api/error-message";

export function costErrorMessage(error: unknown): string {
  return localizedServerErrorMessage(error, COST_STALE_MESSAGES, undefined, COST_ERROR_MESSAGES);
}

const supersededDetails = z.object({ activeSheetId: z.string().min(1) });

/** The sheet in force when the BE answered COST_SHEET_SUPERSEDED, else null. */
export function activeSheetIdOf(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "COST_SHEET_SUPERSEDED") return null;
  const parsed = supersededDetails.safeParse(error.details);
  return parsed.success ? parsed.data.activeSheetId : null;
}

/**
 * The BE's field errors of a cost entry (`POST /pricing-requests/{id}/costs`), on the form's paths: `lines[i].unitCost`
 * (or `lines[i]`) on its row, the validity and the note on their own field; anything else stays the form's message.
 */
export function costEntryFieldErrors(error: unknown): { path: string; message: string }[] {
  if (!(error instanceof ApiError)) return [];
  const out: { path: string; message: string }[] = [];
  for (const [field, message] of Object.entries(error.fieldErrors ?? {})) {
    const text = localizedFieldMessage(message, costErrorMessage(error));
    const row = /^lines\[(\d+)\]/.exec(field);
    if (row) out.push({ path: `lines.${row[1]}.unitCost`, message: text });
    else if (field === "validUntil" || field === "note") out.push({ path: field, message: text });
  }
  return out;
}
