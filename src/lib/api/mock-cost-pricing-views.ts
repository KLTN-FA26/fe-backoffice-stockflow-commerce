/**
 * Mock views — giá vốn và hàng chờ giá vốn theo hình BE (`CostSheetService.SheetView`, `CostRequestService.RequestView`,
 * `CostSheetShortcuts.QuoteRequestEntry`, `SkuComparisonService.CostComparison`), dựng từ `mock-cost-pricing-store.ts`.
 */

import { addDays, vnDay } from "./mock-quote-seed";
import {
  ACCOUNTANT_NAME,
  costStore,
  MOCK_POLICY,
  skuFacts,
  type MockBreak,
  type MockRequest,
  type MockSheet,
} from "./mock-cost-pricing-store";

const round2 = (n: number) => Math.round(n * 100) / 100;
const markedUp = (cost: number, percent: number) => (cost * (100 + percent)) / 100;

export function stateOf(sheet: MockSheet, today = vnDay()) {
  if (sheet.status === "SUPERSEDED") return "SUPERSEDED" as const;
  return sheet.validUntil < today ? ("EXPIRED" as const) : ("VALID" as const);
}

export const activeSheetOf = (sku: string) =>
  costStore.sheets.find((s) => s.sku === sku && s.status === "ACTIVE");

/** `PriceBand.of`: the sheet's own band (per-break pair first) else the default policy. */
function bandOf(sheet: MockSheet, b: MockBreak) {
  const own = sheet.band;
  const perBreak = own?.breaks.find((p) => p.minCartons === b.minCartons);
  const min = perBreak?.min ?? own?.min ?? MOCK_POLICY.min;
  const target = perBreak?.target ?? own?.target ?? MOCK_POLICY.target;
  const floor = Math.ceil(markedUp(b.unitCost, min));
  const suggested = Math.ceil(markedUp(b.unitCost, target) / MOCK_POLICY.step) * MOCK_POLICY.step;
  return {
    minMarkupPercent: min,
    targetMarkupPercent: target,
    floorUnitPrice: floor,
    suggestedUnitPrice: suggested,
    floorMarginOnPrice: round2(((floor - b.unitCost) * 100) / floor),
    suggestedMarginOnPrice: round2(((suggested - b.unitCost) * 100) / suggested),
    layer: own ? "SKU" : "DEFAULT",
  };
}

export function sheetView(sheet: MockSheet, withHistory: boolean) {
  const facts = skuFacts(sheet.sku);
  const source = costStore.sheets.find((s) => s.id === sheet.sourceSheetId);
  const band = sheet.band;
  return {
    id: sheet.id,
    sku: sheet.sku,
    customerSkuId: facts?.customerSkuId ?? "",
    customerId: facts?.customerId ?? "",
    customerName: facts?.customerName ?? null,
    productType: {
      id: "a7900000-0000-4000-8000-000000000001",
      code: "LY_GIAY",
      name: "Ly giấy",
      shape: "CUP",
      sortOrder: 1,
      status: "ACTIVE",
    },
    status: sheet.status,
    state: stateOf(sheet),
    origin: sheet.origin,
    sourceSheet: source ? { id: source.id, sku: source.sku } : null,
    validFrom: sheet.validFrom,
    validUntil: sheet.validUntil,
    breaks: [...sheet.breaks]
      .sort((a, b) => a.minCartons - b.minCartons)
      .map((b) => ({ ...b, band: bandOf(sheet, b) })),
    override: band
      ? {
          id: band.id,
          minMarkupPercent: band.min,
          targetMarkupPercent: band.target,
          breaks: band.breaks.map((p) => ({
            minCartons: p.minCartons,
            minMarkupPercent: p.min,
            targetMarkupPercent: p.target,
          })),
          reason: band.reason,
          setBy: null,
          setByName: "Quản lý bán hàng demo",
          setAt: band.setAt,
          keptFromOverrideId: band.keptFromOverrideId,
          version: band.version,
        }
      : null,
    enteredBy: null,
    enteredByName: ACCOUNTANT_NAME,
    enteredAt: sheet.enteredAt,
    note: sheet.note,
    version: sheet.version,
    history: withHistory
      ? [
          {
            kind: "COST",
            action: sheet.origin,
            by: null,
            byName: ACCOUNTANT_NAME,
            at: sheet.enteredAt,
            note: sheet.note,
          },
        ]
      : [],
  };
}

/** `CostRequest.missing`: no sheet, past its last day, or below its lowest break. */
export function missingOf(cartons: readonly number[], sku: string) {
  const sheet = activeSheetOf(sku);
  if (!sheet || stateOf(sheet) !== "VALID") return [...cartons];
  const lowest = Math.min(...sheet.breaks.map((b) => b.minCartons));
  return cartons.filter((c) => c < lowest);
}

export function requestView(req: MockRequest) {
  const facts = skuFacts(req.sku);
  const dueAt = new Date(Date.parse(req.openedAt) + 86_400_000).toISOString();
  return {
    id: req.id,
    sku: req.sku,
    customerSkuId: facts?.customerSkuId ?? "",
    customerId: facts?.customerId ?? "",
    customerName: facts?.customerName ?? null,
    cartons: req.cartons,
    missingCartons: req.status === "OPEN" ? missingOf(req.cartons, req.sku) : [],
    revisionOf: null,
    sources: req.sources.map((s) => ({
      ...s,
      requestedBy: null,
      withdrawnAt: null,
    })),
    openedAt: req.openedAt,
    dueAt,
    overdue: req.status === "OPEN" && Date.parse(dueAt) < Date.now(),
    status: req.status,
    fulfilledAt: req.fulfilledAt,
    cancelledAt: req.cancelledAt,
    cancelKind: req.cancelKind,
    cancelReason: req.cancelReason,
    version: req.version,
  };
}

export function summaryOf(sheet: MockSheet | undefined) {
  if (!sheet) return null;
  return {
    id: sheet.id,
    sku: sheet.sku,
    status: sheet.status,
    state: stateOf(sheet),
    origin: sheet.origin,
    validFrom: sheet.validFrom,
    validUntil: sheet.validUntil,
    breaks: sheet.breaks.map(({ minCartons, unitCost }) => ({ minCartons, unitCost })),
    version: sheet.version,
  };
}

/** A SKU that revises nothing: `parent` null, the screen shows no block. */
export function comparisonOf(sku: string) {
  const facts = skuFacts(sku);
  return {
    current: {
      customerSkuId: facts?.customerSkuId ?? "",
      sku,
      name: null,
      status: "ACTIVE",
      print: null,
    },
    parent: null,
    parentLastCostSheet: null,
    parentPlateSets: [],
    differences: [],
  };
}

export const defaultValidUntil = (from: string) => addDays(from, MOCK_POLICY.validityDays);
