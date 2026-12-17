/**
 * Mock costs of customers' SKUs and the margin policy (ADR-0021, BE `CostSheet`, `PriceBand`, `MarginPolicy`), the ONE
 * source the mock price check, the mock quote's `priceCheck` / `priceReview` and the unpriced line's default price read.
 * Package P3 (cost sheets) and P4 (margin policy) extend this store rather than keeping their own.
 *
 * Rules copied from the BE: a sheet holds breaks of a unit cost (`minCartons` → `unitCost`) and a validity; the cost of a
 * quantity is the largest break at or below it, none below the lowest break (`CostSheet.costAt`). The band of a cost
 * (`PriceBand`): floor = ceil(cost × (100 + min%) / 100), suggested = ceil(cost × (100 + target%) / 100 / step) × step.
 * The default policy is the BE seed's: 10% / 30%, step 1 (V20270420000100).
 */

import { currentPolicy, mockCompanyPair, mockPairOfSku, resetMockPolicy } from "./mock-cost-policy";
import { TSM_SKU, XANH_SKU } from "./mock-quote-seed";

import type { MockMarginPair, MockPolicyState } from "./mock-cost-policy";

import type { PriceCheckVerdict } from "@/constants/quote-costing";

export interface MockCostBreak {
  minCartons: number;
  /** VND per unit (one cup). */
  unitCost: number;
}

export interface MockCostSheet {
  id: string;
  sku: string;
  breaks: MockCostBreak[];
  /** Last valid Vietnam day, `YYYY-MM-DD`. */
  validUntil: string;
}

/**
 * Far ahead on purpose: tests pin the clock at many dates (2026-11 ... 2099), and a seed validity counted from the real
 * day would expire under some of them. A test of an expired cost saves its own sheet.
 */
const SEED_VALID_UNTIL = "2099-12-31";

/**
 * Seed: the two WF-02 demo SKUs, chosen so the suggested price (+30%) of each break is the per-unit price the demo
 * quotes were priced at before the rescope - a blank line keeps the demo totals. XANH 961 đ ≥ 20 cartons (floor 1.058,
 * suggested 1.250), 884 đ ≥ 50 (973 / 1.150), 807 đ ≥ 100 (888 / 1.050); TSM 1.000 đ ≥ 20 (1.100 / 1.300), 923 đ ≥ 50
 * (1.016 / 1.200), 846 đ ≥ 100 (931 / 1.100) - the seeded review's 900 đ at 100 cartons is below its floor.
 */
function seed(): MockCostSheet[] {
  return [
    {
      id: "0193f0c0-0000-7000-8000-00000000c001",
      sku: XANH_SKU,
      breaks: [
        { minCartons: 20, unitCost: 961 },
        { minCartons: 50, unitCost: 884 },
        { minCartons: 100, unitCost: 807 },
      ],
      validUntil: SEED_VALID_UNTIL,
    },
    {
      id: "0193f0c0-0000-7000-8000-00000000c002",
      sku: TSM_SKU,
      breaks: [
        { minCartons: 20, unitCost: 1000 },
        { minCartons: 50, unitCost: 923 },
        { minCartons: 100, unitCost: 846 },
      ],
      validUntil: SEED_VALID_UNTIL,
    },
  ];
}

let sheets = seed();

/** Back to the seed (tests). */
export function resetMockCosts(): void {
  sheets = seed();
  resetMockPolicy();
}

/** The SKU's sheet in force (one per SKU), or null. */
export function findMockCostSheet(sku: string): MockCostSheet | null {
  const code = sku.trim().toUpperCase();
  return sheets.find((sheet) => sheet.sku.toUpperCase() === code) ?? null;
}

/** Saves a sheet as the SKU's one in force (the older one is superseded). */
export function saveMockCostSheet(sheet: MockCostSheet): void {
  sheets = [...sheets.filter((item) => item.sku.toUpperCase() !== sheet.sku.toUpperCase()), sheet];
}

export interface MockBand {
  unitCost: number;
  floor: number;
  suggested: number;
  costValidUntil: string;
}

export type MockBandReading =
  | { band: MockBand; missing: null }
  | { band: null; missing: "NO_COST" | "COST_EXPIRED" | "BELOW_LOWEST_BREAK" };

/**
 * BE `PriceBand.of`: floor and suggested per unit, whole VND. Without `pair`, the company's pair and step in force (P4:
 * what the margin policy page saved).
 */
export function bandOfCost(
  unitCost: number,
  pair: MockMarginPair = mockCompanyPair(),
): Omit<MockBand, "costValidUntil"> {
  const { minMarkupPercent, targetMarkupPercent, roundingStep } = pair;
  return {
    unitCost,
    floor: Math.ceil((unitCost * (100 + minMarkupPercent)) / 100),
    suggested:
      Math.ceil((unitCost * (100 + targetMarkupPercent)) / 100 / roundingStep) * roundingStep,
  };
}

/** The band of `sku` at `cartons` (BE `CostBands.read`), or why there is none. */
export function mockBandAt(
  sku: string,
  cartons: number,
  policy: MockPolicyState = currentPolicy(),
): MockBandReading {
  const sheet = findMockCostSheet(sku);
  if (!sheet) return { band: null, missing: "NO_COST" };
  if (sheet.validUntil < new Date().toISOString().slice(0, 10))
    return { band: null, missing: "COST_EXPIRED" };
  const hit = [...sheet.breaks]
    .sort((a, b) => b.minCartons - a.minCartons)
    .find((item) => item.minCartons <= cartons);
  if (!hit) return { band: null, missing: "BELOW_LOWEST_BREAK" };
  return {
    band: {
      ...bandOfCost(hit.unitCost, mockPairOfSku(sku, policy)),
      costValidUntil: sheet.validUntil,
    },
    missing: null,
  };
}

/** BE `QuoteFloorCheck` as Sales read it (`forSales`: BELOW_COST reads BELOW_FLOOR). Per unit. */
export function mockVerdict(reading: MockBandReading, unitPrice: number | null): PriceCheckVerdict {
  if (!reading.band) return reading.missing;
  if (unitPrice === null) return "NOT_PRICED";
  if (unitPrice >= reading.band.suggested) return "AT_OR_ABOVE_SUGGESTED";
  return unitPrice >= reading.band.floor ? "DISCRETION" : "BELOW_FLOOR";
}

/** Whether a verdict sends the quote to the Sales Manager (below the floor). */
export const mockNeedsApproval = (verdict: PriceCheckVerdict) => verdict === "BELOW_FLOOR";

// P4: the margin policy every band reads lives beside this store, in `mock-cost-policy.ts` (one store, two files).
export * from "./mock-cost-policy";

/** `PriceZone.of` (staff side: BELOW_COST kept). */
export function mockZone(band: MockBand, unitPrice: number) {
  if (unitPrice >= band.suggested) return "AT_OR_ABOVE_SUGGESTED" as const;
  if (unitPrice >= band.floor) return "DISCRETION" as const;
  return unitPrice >= band.unitCost ? ("BELOW_FLOOR" as const) : ("BELOW_COST" as const);
}

/** Takes the SKU's sheet away (tests of a SKU with no cost: its breaks read NO_COST). */
export function dropMockCostSheet(sku: string): void {
  sheets = sheets.filter((item) => item.sku.toUpperCase() !== sku.trim().toUpperCase());
}
