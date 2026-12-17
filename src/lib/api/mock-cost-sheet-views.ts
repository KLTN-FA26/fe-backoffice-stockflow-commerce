/**
 * Mock views of cost sheets and cost requests in the BE's shapes (`CostSheetService.SheetView`,
 * `CostRequestService.RequestView`, `CostSheetShortcuts.QuoteRequestEntry`, `SkuComparisonService.CostComparison`), built
 * from `mock-cost-store.ts` (the sheets the price check reads) and `mock-cost-requests.ts`.
 */

import { ACCOUNTANT_NAME, type MockCostRequest } from "./mock-cost-requests";
import {
  bandOfCost,
  findMockCostSheet,
  markupsAt,
  mockCostSheets,
  mockSkuFacts,
  currentPolicy,
  type MockCostSheetRecord,
} from "./mock-cost-store";
import { addDays, vnDay } from "./mock-quote-seed";

const round2 = (n: number) => Math.round(n * 100) / 100;

export function stateOf(sheet: MockCostSheetRecord, today = vnDay()) {
  if (sheet.status === "SUPERSEDED") return "SUPERSEDED" as const;
  return sheet.validUntil < today ? ("EXPIRED" as const) : ("VALID" as const);
}

/** The SKU's sheet in force, with every P3 fact. */
export const activeSheetOf = (sku: string) =>
  (findMockCostSheet(sku) as MockCostSheetRecord | null) ?? undefined;

/** `PriceBand.of` with the layer it came from: margins on the price, HALF_UP to 2 decimals. */
function bandOf(sheet: MockCostSheetRecord, b: { minCartons: number; unitCost: number }) {
  const markups = markupsAt(sheet, b.minCartons);
  const { floor, suggested } = bandOfCost(b.unitCost, markups);
  return {
    minMarkupPercent: markups.minMarkupPercent,
    targetMarkupPercent: markups.targetMarkupPercent,
    floorUnitPrice: floor,
    suggestedUnitPrice: suggested,
    floorMarginOnPrice: round2(((floor - b.unitCost) * 100) / floor),
    suggestedMarginOnPrice: round2(((suggested - b.unitCost) * 100) / suggested),
    layer: markups.layer,
  };
}

const PRODUCT_TYPE = {
  id: "a7900000-0000-4000-8000-000000000001",
  code: "LY_GIAY",
  name: "Ly giấy",
  shape: "CUP",
  sortOrder: 1,
  status: "ACTIVE",
};

const customerOf = (sku: string) => {
  const facts = mockSkuFacts(sku);
  return {
    customerSkuId: facts?.customerSkuId ?? "",
    customerId: facts?.customerId ?? "",
    customerName: facts?.customerName ?? null,
  };
};

export function sheetView(sheet: MockCostSheetRecord, withHistory: boolean) {
  const source = mockCostSheets().find((s) => s.id === sheet.sourceSheetId);
  const band = sheet.band;
  return {
    id: sheet.id,
    sku: sheet.sku,
    ...customerOf(sheet.sku),
    productType: PRODUCT_TYPE,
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

/** `CostRequest.missingCartons`: no sheet, past its last day, or below its lowest break. */
export function missingOf(cartons: readonly number[], sku: string) {
  const sheet = activeSheetOf(sku);
  if (!sheet || stateOf(sheet) !== "VALID") return [...cartons];
  const lowest = Math.min(...sheet.breaks.map((b) => b.minCartons));
  return cartons.filter((c) => c < lowest);
}

export function requestView(req: MockCostRequest) {
  const facts = mockSkuFacts(req.sku);
  const parent = facts?.revisionOf ? mockSkuFacts(facts.revisionOf) : null;
  const dueAt = new Date(Date.parse(req.openedAt) + 86_400_000).toISOString();
  return {
    id: req.id,
    sku: req.sku,
    ...customerOf(req.sku),
    cartons: req.cartons,
    missingCartons: req.status === "OPEN" ? missingOf(req.cartons, req.sku) : [],
    revisionOf:
      parent && facts?.revisionOf
        ? { customerSkuId: parent.customerSkuId, sku: facts.revisionOf }
        : null,
    sources: req.sources.map((s) => ({ ...s, requestedBy: null, withdrawnAt: null })),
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

/** The SKU's newest sheet in any state (`CostSheetShortcuts.summary`), or null. */
export function newestSummaryOf(sku: string | null | undefined) {
  const sheet = sku ? mockCostSheets().find((s) => s.sku === sku) : undefined;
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

/** `SkuComparisonService.CostComparison`: `parent` null for a SKU revising nothing (no block on screen). */
export function comparisonOf(sku: string) {
  const facts = mockSkuFacts(sku);
  const current = {
    customerSkuId: facts?.customerSkuId ?? "",
    sku,
    name: facts?.name ?? null,
    status: "ACTIVE",
    print: null,
  };
  const parentSku = facts?.revisionOf;
  const parent = parentSku ? mockSkuFacts(parentSku) : null;
  if (!parentSku || !parent)
    return {
      current,
      parent: null,
      parentLastCostSheet: null,
      parentPlateSets: [],
      differences: [],
    };
  const last = newestSummaryOf(parentSku);
  return {
    current,
    parent: {
      customerSkuId: parent.customerSkuId,
      sku: parentSku,
      name: parent.name,
      status: "ACTIVE",
      print: null,
    },
    parentLastCostSheet: last
      ? {
          id: last.id,
          status: last.status,
          validFrom: last.validFrom,
          validUntil: last.validUntil,
          breaks: last.breaks,
        }
      : null,
    parentPlateSets: [
      {
        id: "a7600000-0000-4000-8000-000000000001",
        status: "IN_USE",
        expired: false,
        plateCount: 2,
        holderName: "Nhà in demo",
        lastUsedOn: addDays(vnDay(), -40),
        unitsPrinted: 50_000,
        keepUntil: addDays(vnDay(), 140),
        cost: 1_500_000,
      },
    ],
    differences: ["COLOUR_COUNT"],
  };
}

export const defaultValidUntil = (from: string) =>
  addDays(from, currentPolicy().defaults.costValidityDays);
