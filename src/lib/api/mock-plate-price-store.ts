/**
 * The plate price list of the mock BE (contract `/plate-prices`, 23/12): the price of one plate by print method, or by
 * method and product type. Dry offset has no price, so every "Chưa có giá" and "Chờ giá" can be seen; the others are the
 * demo seed's. The mock's plate sets do not know their product type, so they read the method's general price.
 */

import { marginMock } from "./mock-margin-policy-store";
import { mockPlateSets } from "./mock-plate-set-store";
import { MOCK_PRINT_METHODS } from "./mock-print-methods";

import type { MockPlateSet } from "./mock-plate-set-store";

export interface MockPlatePrice {
  id: string;
  methodCode: string;
  productTypeId: string | null;
  unitPrice: number;
  version: number;
  updatedAt: string;
  updatedByName: string | null;
}

const PER_RUN_METHODS = ["SCREEN"];
const CUP_PET = "a4280ab1-b689-176c-99a8-d17344c849d6";
const SEEDED_AT = "2026-12-23T02:00:00Z";
const ID = (n: number) => `99999999-9999-4999-8999-${String(n).padStart(12, "0")}`;

const seed = (): MockPlatePrice[] =>
  (
    [
      ["SCREEN", null, 250_000],
      ["OFFSET", null, 400_000],
      ["FLEXO", null, 500_000],
      ["FLEXO", CUP_PET, 600_000],
    ] as const
  ).map(([methodCode, productTypeId, unitPrice], index) => ({
    id: ID(index + 1),
    methodCode,
    productTypeId,
    unitPrice,
    version: 0,
    updatedAt: SEEDED_AT,
    updatedByName: "Quản lý kinh doanh",
  }));

const change = (price: MockPlatePrice, action: string, values: Record<string, unknown>) => ({
  id: crypto.randomUUID(),
  action,
  methodCode: price.methodCode,
  methodName: methodName(price.methodCode),
  productTypeId: price.productTypeId,
  productTypeName: typeName(price.productTypeId),
  unitPriceBefore: null,
  unitPriceAfter: null,
  note: null,
  changedAt: price.updatedAt,
  changedByName: price.updatedByName,
  ...values,
});

export const methodName = (code: string) =>
  MOCK_PRINT_METHODS.find((method) => method.code === code)?.name ?? null;
export const typeName = (id: string | null) =>
  marginMock.types.find((type) => type.printProductTypeId === id)?.name ?? null;

const seedChanges = (prices: MockPlatePrice[]) =>
  prices.map((price) => change(price, "CREATE", { unitPriceAfter: price.unitPrice })).reverse();

const first = seed();
export const platePriceMock = { prices: first, changes: seedChanges(first) };

export function resetPlatePriceMock(): void {
  platePriceMock.prices = seed();
  platePriceMock.changes = seedChanges(platePriceMock.prices);
}

/** One row of `plate_price_change`, newest first. */
export function logPlatePrice(
  price: MockPlatePrice,
  action: "CREATE" | "UPDATE" | "DELETE",
  values: { unitPriceBefore?: number; unitPriceAfter?: number; note?: string | null },
) {
  platePriceMock.changes.unshift(
    change(price, action, { ...values, changedAt: new Date().toISOString() }),
  );
}

/** The method's general price, what a new making of a mock plate set costs per plate. */
export const mockPlatePrice = (methodCode: string): number | null =>
  platePriceMock.prices.find((p) => p.methodCode === methodCode && p.productTypeId === null)
    ?.unitPrice ?? null;

const waiting = (set: MockPlateSet) => set.cost === null && set.status !== "RETIRED";

/** Rule 5: sets nobody pays yet follow the list while their cost came from it; the ones without a cost get one. */
export function applyMockPlatePrice(methodCode: string): void {
  const unitPrice = mockPlatePrice(methodCode);
  if (unitPrice === null) return;
  for (const set of mockPlateSets()) {
    const follows =
      set.unitPrice !== null &&
      ((set.status === "NOT_MADE" && set.feeState === "OWED") ||
        (set.status === "IN_USE" && set.plateReuse === "PER_RUN"));
    const cost = unitPrice * set.plateCount;
    if (set.methodCode !== methodCode || cost === set.cost || !(waiting(set) || follows)) continue;
    set.history.unshift({
      action: "COST_CORRECTED",
      costBefore: set.cost,
      costAfter: cost,
      at: new Date().toISOString(),
    });
    set.cost = cost;
    set.unitPrice = unitPrice;
    set.version += 1;
  }
}

/** `GET /plate-prices`. */
export const platePriceView = () => ({
  methods: MOCK_PRINT_METHODS.map((method) => {
    const own = platePriceMock.prices.filter((price) => price.methodCode === method.code);
    return {
      code: method.code,
      name: method.name,
      status: method.status,
      plateReuse: PER_RUN_METHODS.includes(method.code) ? "PER_RUN" : "REUSABLE",
      waitingSets: mockPlateSets().filter((s) => s.methodCode === method.code && waiting(s)).length,
      general: own.find((price) => price.productTypeId === null) ?? null,
      byProductType: own
        .filter((price) => price.productTypeId !== null)
        .map((price) => ({ ...price, productTypeName: typeName(price.productTypeId) })),
    };
  }),
  productTypes: marginMock.types.map(({ printProductTypeId, ...type }) => ({
    id: printProductTypeId,
    ...type,
  })),
});
