import { describe, expect, it } from "vitest";

import {
  COST_REQUEST_TRANSITIONS,
  COST_SHEET_TRANSITIONS,
  costRequestActions,
  costSheetActions,
  liveQuoteRequestOf,
} from "../lifecycle";
import { costRequestDtoSchema } from "../request-schemas";
import { costSheetDtoSchema } from "../schemas";
import { GRANTS, oldBand, oldSheet, request, sheet } from "./fixtures";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const can = (grants: readonly string[]) => (code: PermissionCode) => grants.includes(code);
const parsedSheet = costSheetDtoSchema.parse(sheet);
const parsedRequest = costRequestDtoSchema.parse(request);

describe("state tables", () => {
  it("terminal states have no way out", () => {
    expect(COST_SHEET_TRANSITIONS.SUPERSEDED).toEqual([]);
    expect(COST_REQUEST_TRANSITIONS.FULFILLED).toEqual([]);
    expect(COST_REQUEST_TRANSITIONS.CANCELLED).toEqual([]);
    expect(COST_REQUEST_TRANSITIONS.OPEN).toEqual(["FULFILLED", "CANCELLED"]);
  });
});

describe("costSheetActions — gating by role", () => {
  it("Accountant extends and replaces, never touches the band", () => {
    expect(costSheetActions(parsedSheet, can(GRANTS.ACCOUNTANT))).toEqual(["extend", "replace"]);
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
  it("an expired sheet may still be extended; a replaced one nothing", () => {
    const expired = costSheetDtoSchema.parse({ ...sheet, state: "EXPIRED" });
    expect(costSheetActions(expired, can(GRANTS.ACCOUNTANT))).toEqual(["extend", "replace"]);
    const replaced = costSheetDtoSchema.parse(oldSheet);
    expect(
      costSheetActions(replaced, can([...GRANTS.ACCOUNTANT, ...GRANTS.SALES_MANAGER])),
    ).toEqual([]);
  });
});

describe("costRequestActions — gating by role", () => {
  it("Accountant enters (and for the whole quote request), compares, cannot cancel", () => {
    expect(costRequestActions(parsedRequest, can(GRANTS.ACCOUNTANT))).toEqual([
      "enter",
      "enterAll",
      "compare",
    ]);
  });
  it("Sales Staff cancel, and see no cost comparison", () => {
    expect(costRequestActions(parsedRequest, can(GRANTS.SALES_STAFF))).toEqual(["cancel"]);
  });
  it("Sales Manager compares and cancels", () => {
    expect(costRequestActions(parsedRequest, can(GRANTS.SALES_MANAGER))).toEqual([
      "compare",
      "cancel",
    ]);
  });
  it("a fulfilled request keeps only the comparison; one that revises nothing not even that", () => {
    const done = costRequestDtoSchema.parse({ ...request, status: "FULFILLED" });
    expect(costRequestActions(done, can([...GRANTS.ACCOUNTANT, ...GRANTS.SALES_MANAGER]))).toEqual([
      "compare",
    ]);
    const plain = costRequestDtoSchema.parse({
      ...request,
      status: "CANCELLED",
      revisionOf: undefined,
    });
    expect(costRequestActions(plain, can(GRANTS.SALES_MANAGER))).toEqual([]);
  });
  it("the whole-quote-request entry needs a live QUOTE_REQUEST source", () => {
    expect(liveQuoteRequestOf(parsedRequest)).toBe(request.sources[0]?.quoteRequestId);
    const withdrawn = costRequestDtoSchema.parse({
      ...request,
      sources: [{ ...request.sources[0], withdrawnAt: "2026-12-17T03:00:00Z" }],
    });
    expect(liveQuoteRequestOf(withdrawn)).toBeNull();
    expect(costRequestActions(withdrawn, can(GRANTS.ACCOUNTANT))).toEqual(["enter", "compare"]);
  });
});
