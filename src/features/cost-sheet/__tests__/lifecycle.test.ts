import { describe, expect, it } from "vitest";

import { PRICING_REQUEST_STATUSES } from "@/constants/quote-costing";

import { COST_SHEET_TRANSITIONS, costingActions, costSheetActions } from "../lifecycle";
import { costSheetDtoSchema } from "../schemas";
import { GRANTS, historicSheet, oldBand, oldSheet, sheet } from "./fixtures";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const can = (grants: readonly string[]) => (code: PermissionCode) => grants.includes(code);
const parsedSheet = costSheetDtoSchema.parse(sheet);
const ALL = [...GRANTS.ACCOUNTANT, ...GRANTS.SALES_MANAGER];
/** The fixture's sheet runs until 01/03/2027: this day leaves it seven days. */
const NEAR_END = "2027-02-22";

describe("state tables", () => {
  it("a replaced or closed sheet has no way out", () => {
    expect(COST_SHEET_TRANSITIONS.CLOSED).toEqual([]);
    expect(COST_SHEET_TRANSITIONS.SUPERSEDED).toEqual([]);
    expect(COST_SHEET_TRANSITIONS.VALID).toEqual(["EXPIRED", "SUPERSEDED"]);
  });
});

describe("costSheetActions — gating by role (no new sheet by hand since 18/12/2026)", () => {
  it("Accountant extends, never replaces nor touches the band", () => {
    expect(costSheetActions(parsedSheet, can(GRANTS.ACCOUNTANT), NEAR_END)).toEqual(["extend"]);
  });
  it("offers to extend from seven days before the last day, not while the cost is fresh", () => {
    const on = (today: string) => costSheetActions(parsedSheet, can(GRANTS.ACCOUNTANT), today);
    expect(on("2026-12-29")).toEqual([]);
    expect(on("2027-02-21")).toEqual([]);
    expect(on("2027-02-22")).toEqual(["extend"]);
    expect(on("2027-03-01")).toEqual(["extend"]);
  });
  it("whoever holds both rights keeps the band's action on a fresh cost", () => {
    expect(costSheetActions(parsedSheet, can(ALL), "2026-12-29")).toEqual(["override"]);
    expect(costSheetActions(parsedSheet, can(ALL), NEAR_END)).toEqual(["extend", "override"]);
  });
  it("Sales Manager sets the band, and removes it only when there is one", () => {
    expect(costSheetActions(parsedSheet, can(GRANTS.SALES_MANAGER))).toEqual(["override"]);
    const withBand = costSheetDtoSchema.parse({ ...sheet, override: oldBand });
    expect(costSheetActions(withBand, can(GRANTS.SALES_MANAGER))).toEqual([
      "override",
      "removeOverride",
    ]);
  });
  it("Production Coordinator and Sales Staff only read", () => {
    expect(costSheetActions(parsedSheet, can(GRANTS.PRODUCTION_COORDINATOR))).toEqual([]);
    expect(costSheetActions(parsedSheet, can(GRANTS.SALES_STAFF))).toEqual([]);
  });
  it("an expired sheet may still be extended; a replaced or closed one nothing", () => {
    const expired = costSheetDtoSchema.parse({ ...sheet, state: "EXPIRED" });
    expect(costSheetActions(expired, can(GRANTS.ACCOUNTANT), "2027-04-01")).toEqual(["extend"]);
    expect(costSheetActions(costSheetDtoSchema.parse(oldSheet), can(ALL))).toEqual([]);
    expect(costSheetActions(costSheetDtoSchema.parse(historicSheet), can(ALL))).toEqual([]);
  });
});

describe("costingActions — the costing step (HOP-DONG-API §2.8, §4.2)", () => {
  it("AWAITING_COST + Accountant: enter costs and return to Sales", () => {
    expect(costingActions("AWAITING_COST", can(GRANTS.ACCOUNTANT))).toEqual([
      "enterCosts",
      "returnToSales",
    ]);
  });
  it("Sales Manager and Coordinator read the facts, never enter", () => {
    expect(costingActions("AWAITING_COST", can(GRANTS.SALES_MANAGER))).toEqual([]);
    expect(costingActions("AWAITING_COST", can(GRANTS.PRODUCTION_COORDINATOR))).toEqual([]);
  });
  it("every other state is read only, even for the Accountant", () => {
    for (const status of PRICING_REQUEST_STATUSES.filter((s) => s !== "AWAITING_COST"))
      expect(costingActions(status, can(GRANTS.ACCOUNTANT)), status).toEqual([]);
  });
});
