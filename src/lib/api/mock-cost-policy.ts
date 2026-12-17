/**
 * The mock margin policy (BE `MarginPolicy`, ADR-0021 layers a and b): part of the mock cost store
 * (`mock-cost-store.ts` re-exports it), kept in its own file for size. Every band the store works reads it, so a policy
 * saved on the margin policy page moves the floor and the suggested price the quote's price check sees.
 */

import { TSM_SKU, XANH_SKU } from "./mock-quote-seed";

/** BE seed of `ordering.margin_policy` (company default). */
export const MOCK_MARGIN_POLICY = {
  minMarkupPercent: 10,
  targetMarkupPercent: 30,
  roundingStep: 1,
  costValidityDays: 30,
} as const;

export interface MockMarginPair {
  minMarkupPercent: number;
  targetMarkupPercent: number;
  roundingStep: number;
}

/** Layer (a) and the cost flow's settings, as `GET /pricing-settings/margins` returns `defaults`. */
export interface MockMarginDefaults {
  minMarkupPercent: number;
  targetMarkupPercent: number;
  suggestedPriceStep: number;
  costValidityDays: number;
  costExpiryNoticeDays: number;
  costDigestTime: string;
  costRequestDueHours: number;
  priceReviewDueHours: number;
  version: number;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: string | null;
}

export interface MockTypePair {
  minMarkupPercent: number;
  targetMarkupPercent: number;
  version: number;
}

export interface MockPolicyState {
  defaults: MockMarginDefaults;
  /** Layer (b): print product type id → its own pair. */
  typePairs: Map<string, MockTypePair>;
}

/** `CUP_PAPER_WHITE` (`md5('print-product-type:CUP_PAPER_WHITE')`, seed V20270410000200). */
export const MOCK_CUP_PAPER_WHITE = "be66c150-1c99-c5f0-4725-f57fe87acd62";

/**
 * The print product type of a mock SKU (BE: its template's material, `print_product_type_materials`). Both WF-02 SKUs are
 * printed on template LY-GIAY-DEMO-12OZ, material `paper-white` (demo V20261124000600), so CUP_PAPER_WHITE. The BE demo
 * also gives that type a 15 / 40 % pair (V20270420000500); the mock seeds no type pair, as the migrations alone do, so
 * the demo totals above (+30 %) hold until someone sets one on the margin policy page.
 */
const SKU_PRINT_TYPES: Record<string, string> = {
  [XANH_SKU]: MOCK_CUP_PAPER_WHITE,
  [TSM_SKU]: MOCK_CUP_PAPER_WHITE,
};

function seedPolicy(): MockPolicyState {
  return {
    defaults: {
      minMarkupPercent: MOCK_MARGIN_POLICY.minMarkupPercent,
      targetMarkupPercent: MOCK_MARGIN_POLICY.targetMarkupPercent,
      suggestedPriceStep: MOCK_MARGIN_POLICY.roundingStep,
      costValidityDays: MOCK_MARGIN_POLICY.costValidityDays,
      costExpiryNoticeDays: 7,
      costDigestTime: "08:00",
      costRequestDueHours: 8,
      priceReviewDueHours: 8,
      version: 0,
      updatedBy: null,
      updatedByName: null,
      updatedAt: null,
    },
    typePairs: new Map(),
  };
}

let policy = seedPolicy();

/** Back to the seed (`resetMockCosts` calls it). */
export function resetMockPolicy(): void {
  policy = seedPolicy();
}

/** The policy in force (read by every band). */
export const currentPolicy = (): MockPolicyState => policy;

/** Saves layer (a); the caller has checked the version and the bounds. */
export function saveMockMarginDefaults(defaults: MockMarginDefaults): void {
  policy = { ...policy, defaults };
}

/** Sets (`pair`) or removes (null) a type's own pair. */
export function saveMockTypePair(typeId: string, pair: MockTypePair | null): void {
  const typePairs = new Map(policy.typePairs);
  if (pair) typePairs.set(typeId, pair);
  else typePairs.delete(typeId);
  policy = { ...policy, typePairs };
}

export function mockCompanyPair(state: MockPolicyState = policy): MockMarginPair {
  return {
    minMarkupPercent: state.defaults.minMarkupPercent,
    targetMarkupPercent: state.defaults.targetMarkupPercent,
    roundingStep: state.defaults.suggestedPriceStep,
  };
}

export const mockPrintTypeOf = (sku: string): string | null =>
  SKU_PRINT_TYPES[sku.trim().toUpperCase()] ?? null;

/** `MarginPolicy`: the type's pair when it has one (the company's step), else the company's. */
export function mockPairOfSku(sku: string, state: MockPolicyState = policy): MockMarginPair {
  const company = mockCompanyPair(state);
  const typeId = mockPrintTypeOf(sku);
  const own = typeId ? state.typePairs.get(typeId) : undefined;
  return own ? { ...company, ...own, roundingStep: company.roundingStep } : company;
}
