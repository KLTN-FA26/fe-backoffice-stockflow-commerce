/**
 * Cost sheets and cost requests — state tables and action gating (UI only; the BE re-checks every one).
 *
 * A sheet (ADR-0021, BE `CostSheetService.State`): VALID until its last day, then EXPIRED; either is SUPERSEDED when a
 * newer sheet of the SKU is saved (entered, extended, copied) — final, nothing more happens to it
 * (`CostSheet.requireInForce` → COST_SHEET_SUPERSEDED). A request (BR-Q20, BR-Q21; `CostRequest`): OPEN → FULFILLED
 * (a sheet prices every count) | CANCELLED (Sales with a reason, its quote request closed, the SKU retired); both final.
 */

import {
  COST_SHEET_PERMISSIONS,
  MARGIN_POLICY_PERMISSIONS,
  COST_REQUEST_PERMISSIONS,
} from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { CostRequest, CostRequestStatus, CostSheet, CostSheetState } from "./types";

export const COST_SHEET_TRANSITIONS: Readonly<Record<CostSheetState, readonly CostSheetState[]>> = {
  VALID: ["EXPIRED", "SUPERSEDED"],
  EXPIRED: ["SUPERSEDED"],
  SUPERSEDED: [],
};

export const COST_REQUEST_TRANSITIONS: Readonly<
  Record<CostRequestStatus, readonly CostRequestStatus[]>
> = {
  OPEN: ["FULFILLED", "CANCELLED"],
  FULFILLED: [],
  CANCELLED: [],
};

type Can = (code: PermissionCode) => boolean;

export type CostSheetAction = "extend" | "replace" | "override" | "removeOverride";

/**
 * A sheet in force (VALID or EXPIRED, status ACTIVE) may be extended and replaced (`sales-cost-sheets:CREATE`, the
 * Accountant) and given or rid of its own band (`sales-margin-policies:UPDATE`, the Sales Manager); a replaced sheet
 * nothing. An expired sheet may be extended (`CostSheet.extend` only refuses a replaced one).
 */
export function costSheetActions(sheet: CostSheet, can: Can): CostSheetAction[] {
  if (sheet.status !== "ACTIVE" || sheet.state === "SUPERSEDED") return [];
  const actions: CostSheetAction[] = [];
  if (can(COST_SHEET_PERMISSIONS.create)) actions.push("extend", "replace");
  if (can(MARGIN_POLICY_PERMISSIONS.update)) {
    actions.push("override");
    if (sheet.override) actions.push("removeOverride");
  }
  return actions;
}

export type CostRequestAction = "enter" | "enterAll" | "compare" | "cancel";

/** The quote request a live source names, if any (the multi-SKU page is per quote request). */
export function liveQuoteRequestOf(request: CostRequest): string | null {
  const source = request.sources.find(
    (s) => s.kind === "QUOTE_REQUEST" && !s.withdrawnAt && s.quoteRequestId,
  );
  return source?.quoteRequestId ?? null;
}

/**
 * OPEN: the Accountant enters a sheet (`sales-cost-sheets:CREATE`), for the whole quote request when one asks; Sales
 * cancel with a reason (`sales-cost-requests:UPDATE` — the Accountant has none). The comparison reads costs
 * (`sales-cost-sheets:READ`) and only exists for a revision. FULFILLED / CANCELLED: only the comparison.
 */
export function costRequestActions(request: CostRequest, can: Can): CostRequestAction[] {
  const actions: CostRequestAction[] = [];
  const open = request.status === "OPEN";
  if (open && can(COST_SHEET_PERMISSIONS.create)) {
    actions.push("enter");
    if (liveQuoteRequestOf(request)) actions.push("enterAll");
  }
  if (request.revisionOf && can(COST_SHEET_PERMISSIONS.read)) actions.push("compare");
  if (open && can(COST_REQUEST_PERMISSIONS.update)) actions.push("cancel");
  return actions;
}
