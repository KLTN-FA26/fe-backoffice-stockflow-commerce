/**
 * Errors of the cost flow. The BE sends a Vietnamese `message` for every code here (messages_vi `error.COST_*`), shown
 * as is; only the stale answers get the FE's "đã tải lại" sentence. `COST_SHEET_SUPERSEDED` carries
 * `details.activeSheetId`, the sheet in force to open instead.
 */

import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";

const OVERRIDES: Readonly<Record<string, string>> = {
  OPTIMISTIC_LOCK: "Dữ liệu vừa được người khác đổi, đã tải lại — kiểm tra rồi làm lại.",
  COST_REQUEST_NOT_OPEN: "Yêu cầu này không còn mở, đã tải lại.",
};

export function costErrorMessage(error: unknown): string {
  return serverErrorMessage(error, OVERRIDES);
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
      out.push({ path: field, message });
    else if (field.startsWith("breaks")) out.push({ path: "breaks", message });
  }
  return out;
}
