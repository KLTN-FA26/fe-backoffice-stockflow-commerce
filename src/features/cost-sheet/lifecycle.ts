/**
 * Cost sheets and the costing step of a pricing request — state tables and action gating (UI only; the BE re-checks
 * every one).
 *
 * A sheet (ADR-0021, BE `CostSheetService.State`): VALID until its last day, then EXPIRED; either is SUPERSEDED when a
 * newer sheet of the SKU or request is saved (extended, re-costed by a route change) — final, nothing more happens to it
 * (`CostSheet.requireInForce` → COST_SHEET_SUPERSEDED). An old per-SKU sheet may be CLOSED (HOP-DONG-API §4.4): read
 * only. Since 18/12/2026 there is no "new sheet" by hand: costs are entered on a pricing request (§4.2).
 *
 * The costing step (§2.8, §4.2): only an AWAITING_COST request takes costs or goes back to Sales, both by the Accountant
 * (`sales-cost-sheets:CREATE`).
 */

import { COST_SHEET_PERMISSIONS, MARGIN_POLICY_PERMISSIONS } from "@/constants";

import { WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import { COSTING_OPEN_STATUS } from "@/constants/labels-cost-pricing";
import { daysBetween, todayIso } from "@/lib/date-range";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { PricingRequestStatus } from "@/constants/quote-costing";
import type { CostSheet, CostSheetState } from "./types";

export const COST_SHEET_TRANSITIONS: Readonly<Record<CostSheetState, readonly CostSheetState[]>> = {
  VALID: ["EXPIRED", "SUPERSEDED"],
  EXPIRED: ["SUPERSEDED"],
  SUPERSEDED: [],
  CLOSED: [],
};

type Can = (code: PermissionCode) => boolean;

export type CostSheetAction = "extend" | "override" | "removeOverride";

/**
 * Whether extending is worth offering: the sheet has expired, or its last day is as near as the "Giá vốn sắp hết hạn"
 * queue counts, so whoever opens a sheet from that queue finds the button. An extension runs the policy's days from
 * today, so on a fresh sheet it adds nothing and the BE refuses it (COST_SHEET_EXTENSION_NOT_LATER).
 */
function nearsExpiry(sheet: CostSheet, today: string): boolean {
  return (
    sheet.state === "EXPIRED" ||
    daysBetween(today, sheet.validUntil) <= WORK_QUEUE_LIMITS.costSheetExpiringDays
  );
}

/**
 * A sheet in force (VALID or EXPIRED, status ACTIVE) may be extended once it nears its last day
 * (`sales-cost-sheets:CREATE`, the Accountant) and given or rid of its own band (`sales-margin-policies:UPDATE`, the
 * Sales Manager); a replaced or closed sheet nothing.
 */
export function costSheetActions(
  sheet: CostSheet,
  can: Can,
  today: string = todayIso(),
): CostSheetAction[] {
  if (sheet.status !== "ACTIVE" || sheet.state === "SUPERSEDED") return [];
  const actions: CostSheetAction[] = [];
  if (can(COST_SHEET_PERMISSIONS.create) && nearsExpiry(sheet, today)) actions.push("extend");
  if (can(MARGIN_POLICY_PERMISSIONS.update)) {
    actions.push("override");
    if (sheet.override) actions.push("removeOverride");
  }
  return actions;
}

export type CostingAction = "enterCosts" | "returnToSales";

/** AWAITING_COST + the Accountant: enter the costs or send the request back to Sales; any other state: read only. */
export function costingActions(status: PricingRequestStatus, can: Can): CostingAction[] {
  if (status !== COSTING_OPEN_STATUS || !can(COST_SHEET_PERMISSIONS.create)) return [];
  return ["enterCosts", "returnToSales"];
}
