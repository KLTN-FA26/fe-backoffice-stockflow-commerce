/**
 * Errors of the cost flow. The BE throws its refusals here with an English sentence and no bundle key, so
 * `GlobalExceptionHandler` passes that English through (seen live: "Cost sheet <uuid> was already replaced"): a BE
 * message is shown only when it is Vietnamese, else the code's sentence (`COST_ERROR_MESSAGES`); stale answers always say
 * the screen reloaded (`COST_STALE_MESSAGES`). `COST_SHEET_SUPERSEDED` carries `details.activeSheetId`, the sheet in force to open instead.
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
 * The BE's field errors of a cost sheet save, on the form's paths. `CostBreak` names `breaks.minCartons` /
 * `breaks.unitCost` without the row, so those land on the breaks group; `sku` (CUSTOMER_SKU_NOT_FOUND has none, the
 * code is mapped here), the dates and the note on their own field.
 */
export function costSheetFieldErrors(error: unknown): { path: string; message: string }[] {
  if (!(error instanceof ApiError)) return [];
  if (error.code === "CUSTOMER_SKU_NOT_FOUND" || error.code === "COST_SHEET_SKU_INACTIVE")
    return [{ path: "sku", message: costErrorMessage(error) }];
  const out: { path: string; message: string }[] = [];
  for (const [field, message] of Object.entries(error.fieldErrors ?? {})) {
    if (field === "validFrom" || field === "validUntil" || field === "note" || field === "sku")
      out.push({ path: field, message: localizedFieldMessage(message, costErrorMessage(error)) });
    else if (field.startsWith("breaks"))
      out.push({
        path: "breaks",
        message: localizedFieldMessage(message, costErrorMessage(error)),
      });
  }
  return out;
}
