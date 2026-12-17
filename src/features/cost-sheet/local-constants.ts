/**
 * What this package needs that the shared constants (`constants/quote-costing.ts`, `constants/storage-keys.ts`) do not
 * hold yet. Kept here, in one place, until it gets a shared home; nothing else in the feature retypes these values.
 * Values are the BE's own (`origin/develop`).
 */

import type { CostSheetState } from "@/constants/quote-costing";

/** The list never returns SUPERSEDED (`CostSheetService.list` answers an empty page), so it is no filter value. */
export const COST_SHEET_LIST_STATES = [
  "VALID",
  "EXPIRED",
] as const satisfies readonly CostSheetState[];

/** BE `CostSheet.Origin`. */
export const COST_SHEET_ORIGINS = ["ENTERED", "EXTENDED", "COPIED_FROM_PARENT"] as const;
export type CostSheetOrigin = (typeof COST_SHEET_ORIGINS)[number];

/** BE `CostSheet.Status`. */
export const COST_SHEET_STATUSES = ["ACTIVE", "SUPERSEDED"] as const;

/** BE `PrintComparison.Difference`. */
export const PRINT_DIFFERENCES = [
  "METHOD",
  "LAYOUT",
  "COLOUR_COUNT",
  "PLATE_COUNT",
  "INKS",
] as const;
export type PrintDifference = (typeof PRINT_DIFFERENCES)[number];

/** Column / page-size preferences (usePagedList / useColumnVisibility, localStorage — never filters). */
export const COST_STORAGE_KEYS = {
  sheetsList: "stockflow:admin:cost-sheets:config",
  sheetsColumns: "stockflow:admin:cost-sheets:columns",
  requestsList: "stockflow:admin:cost-requests:config",
} as const;
