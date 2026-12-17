/**
 * Mock costs of customers' SKUs and the margin policy (ADR-0021, BE `CostSheet`, `PriceBand`, `MarginPolicy`), the ONE
 * source the mock price check, the mock quote's `priceCheck` / `priceReview` and the unpriced line's default price read.
 * Package P3 (cost sheets) and P4 (margin policy) extend this store rather than keeping their own.
 *
 * Rules copied from the BE: a sheet holds breaks of a unit cost (`minCartons` → `unitCost`) and a validity; the cost of a
 * quantity is the largest break at or below it, none below the lowest break (`CostSheet.costAt`). The band of a cost
 * (`PriceBand`): floor = ceil(cost × (100 + min%) / 100), suggested = ceil(cost × (100 + target%) / 100 / step) × step.
 * The default policy is the BE seed's: 10% / 30%, step 1 (V20270420000100).
 *
 * P3 (cost sheets) adds what its pages read: each sheet's lifecycle facts (origin, from-day, note, version), the SKU's
 * own band (`SkuMarginOverride`, which the band of a break then follows), the superseded sheets, and one mock-only SKU
 * revising XANH so the comparison with the previous SKU has something to show.
 */

import {
  addDays,
  TSM_SKU,
  vnDay,
  vnInstantDaysAgo,
  WF02_DEMO_CUSTOMER_ID,
  WF02_SKUS,
  wf02Customer,
  XANH_SKU,
} from "./mock-quote-seed";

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
  /** P3: the rest of `CostSheet`; a sheet saved without them reads as entered today, version 0, no own band. */
  validFrom?: string;
  origin?: MockCostSheetOrigin;
  sourceSheetId?: string | null;
  band?: MockSkuBand | null;
  enteredAt?: string;
  note?: string | null;
  version?: number;
}

export type MockCostSheetOrigin = "ENTERED" | "EXTENDED" | "COPIED_FROM_PARENT";

/** BE `SkuMarginOverride`: the SKU's own markups, per break where a pair is set, with the reason. */
export interface MockSkuBand {
  id: string;
  min: number;
  target: number;
  breaks: { minCartons: number; min: number; target: number }[];
  reason: string;
  setAt: string;
  keptFromOverrideId: string | null;
  version: number;
}

/** A sheet with every P3 fact filled in, in force or superseded. */
export type MockCostSheetRecord = Required<MockCostSheet> & { status: "ACTIVE" | "SUPERSEDED" };

/** BE seed of `ordering.margin_policy` (company default). */
export const MOCK_MARGIN_POLICY = {
  minMarkupPercent: 10,
  targetMarkupPercent: 30,
  roundingStep: 1,
  costValidityDays: 30,
} as const;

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

/** Mock-only SKU of the demo customer revising XANH (BE `CustomerSku.revisionOf`): the comparison's subject. */
export const XANH_REVISION_SKU = {
  id: "a7000000-0000-4000-8000-0000000000a1",
  sku: "LY-GIAY-DEMO-12OZ-XANH-V2",
  name: "Ly giấy 2 lớp in logo - 12 oz - logo xanh (bản 2)",
  ownerCustomerId: WF02_DEMO_CUSTOMER_ID,
  revisionOf: XANH_SKU,
} as const;

const record = (
  sheet: MockCostSheet,
  status: MockCostSheetRecord["status"],
): MockCostSheetRecord => ({
  validFrom: vnDay(),
  origin: "ENTERED",
  sourceSheetId: null,
  band: null,
  enteredAt: new Date().toISOString(),
  note: null,
  version: 0,
  ...sheet,
  status,
});

/**
 * P3 seed on top of the two above: TSM's sheet before the one in force, with its own band (what "Giữ như bảng trước"
 * keeps), and the revision SKU's sheet, copied from XANH's and ending in 20 days (the expiring tab).
 */
function seedRecords(): MockCostSheetRecord[] {
  const [xanh, tsm] = seed();
  const today = vnDay();
  return [
    record(
      { ...xanh!, validFrom: addDays(today, -30), enteredAt: vnInstantDaysAgo(30, "09:00") },
      "ACTIVE",
    ),
    record(
      {
        ...tsm!,
        validFrom: addDays(today, -30),
        enteredAt: vnInstantDaysAgo(30, "09:00"),
        note: "Giá giấy tháng này",
      },
      "ACTIVE",
    ),
    record(
      {
        id: "0193f0c0-0000-7000-8000-00000000c000",
        sku: TSM_SKU,
        breaks: [
          { minCartons: 20, unitCost: 980 },
          { minCartons: 50, unitCost: 900 },
        ],
        validFrom: addDays(today, -120),
        validUntil: addDays(today, -31),
        enteredAt: vnInstantDaysAgo(120, "09:00"),
        band: {
          id: "0193f0c0-0000-7000-8000-00000000b000",
          min: 20,
          target: 35,
          breaks: [],
          reason: "Khách lâu năm, giữ biên cao",
          setAt: vnInstantDaysAgo(100, "10:00"),
          keptFromOverrideId: null,
          version: 0,
        },
        version: 1,
      },
      "SUPERSEDED",
    ),
    record(
      {
        id: "0193f0c0-0000-7000-8000-00000000c003",
        sku: XANH_REVISION_SKU.sku,
        breaks: xanh!.breaks,
        validFrom: addDays(today, -10),
        validUntil: addDays(today, 20),
        origin: "COPIED_FROM_PARENT",
        sourceSheetId: xanh!.id,
        enteredAt: vnInstantDaysAgo(10, "14:00"),
      },
      "ACTIVE",
    ),
  ];
}

let sheets = seedRecords();

/** Back to the seed (tests). */
export function resetMockCosts(): void {
  sheets = seedRecords();
}

const sameSku = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

/** The SKU's sheet in force (one per SKU), or null. */
export function findMockCostSheet(sku: string): MockCostSheet | null {
  return sheets.find((sheet) => sheet.status === "ACTIVE" && sameSku(sheet.sku, sku)) ?? null;
}

/** Saves a sheet as the SKU's one in force (the older one is superseded). */
export function saveMockCostSheet(sheet: MockCostSheet): void {
  sheets = [
    ...sheets.map((item) =>
      item.status === "ACTIVE" && sameSku(item.sku, sheet.sku)
        ? { ...item, status: "SUPERSEDED" as const }
        : item,
    ),
    record(sheet, "ACTIVE"),
  ];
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

/** BE `PriceBand.of`: floor and suggested per unit, whole VND. */
export function bandOfCost(
  unitCost: number,
  markups: { min: number; target: number } = {
    min: MOCK_MARGIN_POLICY.minMarkupPercent,
    target: MOCK_MARGIN_POLICY.targetMarkupPercent,
  },
): Omit<MockBand, "costValidUntil"> {
  const { min: minMarkupPercent, target: targetMarkupPercent } = markups;
  const { roundingStep } = MOCK_MARGIN_POLICY;
  return {
    unitCost,
    floor: Math.ceil((unitCost * (100 + minMarkupPercent)) / 100),
    suggested:
      Math.ceil((unitCost * (100 + targetMarkupPercent)) / 100 / roundingStep) * roundingStep,
  };
}

/** The band of `sku` at `cartons` (BE `CostBands.read`), or why there is none. */
export function mockBandAt(sku: string, cartons: number): MockBandReading {
  const sheet = findMockCostSheet(sku);
  if (!sheet) return { band: null, missing: "NO_COST" };
  if (sheet.validUntil < new Date().toISOString().slice(0, 10))
    return { band: null, missing: "COST_EXPIRED" };
  const hit = [...sheet.breaks]
    .sort((a, b) => b.minCartons - a.minCartons)
    .find((item) => item.minCartons <= cartons);
  if (!hit) return { band: null, missing: "BELOW_LOWEST_BREAK" };
  const band = { ...bandOfCost(hit.unitCost, markupsAt(sheet, hit.minCartons)) };
  return { band: { ...band, costValidUntil: sheet.validUntil }, missing: null };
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

/* ── P3: cost sheets' pages ─────────────────────────────────────────── */

/** BE `CostBands`: the SKU's own pair for the break, else its own band, else the default policy. */
export function markupsAt(sheet: MockCostSheet, minCartons: number) {
  const own = sheet.band;
  const pair = own?.breaks.find((item) => item.minCartons === minCartons);
  return {
    min: pair?.min ?? own?.min ?? MOCK_MARGIN_POLICY.minMarkupPercent,
    target: pair?.target ?? own?.target ?? MOCK_MARGIN_POLICY.targetMarkupPercent,
  };
}

/** Every sheet, superseded ones included, newest entered first (`GET /customer-skus/{sku}/cost-sheets`). */
export function mockCostSheets(): readonly MockCostSheetRecord[] {
  return [...sheets].reverse().sort((a, b) => b.enteredAt.localeCompare(a.enteredAt));
}

export const findMockCostSheetById = (id: string) =>
  sheets.find((sheet) => sheet.id === id) ?? null;

/** Sets or clears the own band of a sheet in force (`PUT` / `DELETE /cost-sheets/{id}/margin-override`). */
export function setMockSkuBand(sheetId: string, band: MockSkuBand | null): void {
  sheets = sheets.map((sheet) => (sheet.id === sheetId ? { ...sheet, band } : sheet));
}

/** Customer facts of a customer SKU (the WF-02 two, or the mock revision SKU). */
export function mockSkuFacts(sku: string) {
  const code = sku.trim().toUpperCase();
  const found = WF02_SKUS.find((item) => item.sku === code);
  const revision = XANH_REVISION_SKU.sku === code ? XANH_REVISION_SKU : null;
  const owner = found?.ownerCustomerId ?? revision?.ownerCustomerId;
  if (!owner) return null;
  return {
    customerSkuId: found?.id ?? revision!.id,
    customerId: owner,
    customerName: wf02Customer(owner)?.buyer.name ?? null,
    name: found?.name ?? revision!.name,
    revisionOf: revision?.revisionOf ?? null,
  };
}
