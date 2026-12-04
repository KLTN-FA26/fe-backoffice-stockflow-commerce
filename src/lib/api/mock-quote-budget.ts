/**
 * Shipping budget of a quote for the mock (HOP-DONG-API shipping-fee-2026-12-01 §1.3–§1.5, §1.8), deterministic so the
 * demo and the tests read the same numbers, in the shape of the worked example §1.13: every carton is 0,08 m³ and 5 kg;
 * a batch up to 16 m³ takes one TRUCK_5T, a larger one TRUCK_8T (32 m³ each); TRUCK_5T within Hồ Chí Minh (province 79)
 * is priced from the rental catalogue (BE #569: no carrier price); a batch above 3 000 cartons is not priced. Contingency 10 %. The newest run per quote and the
 * snapshots of each send are kept in memory; a send matches the run by its key (the §1.8 fingerprint inputs).
 */

import { text } from "./mock-route-utils";

import type { mockDistanceFee } from "./mock-quote-distance-fee";
import type { MockQuote } from "./mock-quote-store";

const CARTON_M3 = 0.08;
const CARTON_KG = 5;
const CONTINGENCY = 10;
const MAX_BATCH_CARTONS = 3000;
const TRUCKS = {
  small: {
    vehicleTypeId: "vt-truck-5t",
    code: "TRUCK_5T",
    name: "Xe tải 5 tấn",
    m3: 16,
    rental: 1_450_000,
  },
  large: {
    vehicleTypeId: "vt-truck-8t",
    code: "TRUCK_8T",
    name: "Xe tải 8 tấn",
    m3: 32,
    rental: 2_200_000,
  },
} as const;

export interface MockBudgetInput {
  quoteId: string | null;
  originWarehouseId: string;
  /** The address id, else "province:<code>" (§1.8). */
  destination: string;
  provinceCode: string | null;
  hasAddress: boolean;
  batches: number;
  lines: { sku: string; cartons: number; batchCartons: number[] }[];
}

const even = (cartons: number, batches: number) =>
  Array.from(
    { length: batches },
    (_, k) => Math.floor(cartons / batches) + (k < cartons % batches ? 1 : 0),
  );

/** The §1.8 fingerprint inputs of a run, or of a quote's offer. */
export const budgetKey = (
  input: Omit<MockBudgetInput, "quoteId" | "provinceCode" | "hasAddress">,
) =>
  JSON.stringify([
    input.originWarehouseId,
    input.destination,
    input.batches,
    [...input.lines]
      .sort((a, b) => a.sku.localeCompare(b.sku))
      .map((l) => [l.sku, l.cartons, l.batchCartons]),
  ]);

export function offerKey(quote: MockQuote): string | null {
  if (!quote.originWarehouseId) return null;
  const destination =
    quote.deliveryAddressId ??
    (quote.deliveryProvinceCode ? `province:${quote.deliveryProvinceCode}` : null);
  if (!destination) return null;
  const batches = quote.plannedDeliveryBatches ?? 1;
  return budgetKey({
    originWarehouseId: quote.originWarehouseId,
    destination,
    batches,
    lines: quote.lines.map((line) => ({
      sku: line.sku,
      cartons: line.cartons,
      batchCartons: line.batchCartons ?? even(line.cartons, batches),
    })),
  });
}

const round = (value: number, dp: number) => Math.round(value * 10 ** dp) / 10 ** dp;

function priceBatch(batchNo: number, cartons: number) {
  const volumeM3 = round(cartons * CARTON_M3, 4);
  const base = { batchNo, cartons, volumeM3, weightKg: cartons * CARTON_KG, options: [] };
  if (cartons > MAX_BATCH_CARTONS)
    return {
      ...base,
      status: "NOT_PRICED",
      notPricedReason: "TOO_MANY_CARTONS",
      costExclVat: null,
    };
  const truck = volumeM3 <= TRUCKS.small.m3 ? TRUCKS.small : TRUCKS.large;
  const vehicles = truck === TRUCKS.small ? 1 : Math.ceil(volumeM3 / truck.m3);
  const lastFill = Math.round(((volumeM3 - (vehicles - 1) * truck.m3) / truck.m3) * 100);
  const chosen = {
    vehicleTypeId: truck.vehicleTypeId,
    code: truck.code,
    name: truck.name,
    vehicles,
    lastVehicleFillPercent: lastFill,
  };
  // BE #569: no carrier (Ahamove) price — every batch is priced from the rental catalogue
  const unit = truck.rental;
  return {
    ...base,
    status: "PRICED",
    notPricedReason: null,
    chosen,
    priceSource: "RENTAL_PRICE",
    unitPriceExclVat: unit,
    costExclVat: unit * vehicles,
  };
}

/**
 * `QuoteShippingBudgetResponse` for one run (§1.3–§1.5). Pricing round 2: a line's `suggestedSurchargePerCarton` is the
 * distance fee's share (`distanceSuggestion`, by SKU), the vehicle budget's share moved to `budgetSurchargePerCarton`;
 * `suggestedFee` / `suggestedDifference` are null while the distance fee suggests nothing.
 */
export function computeBudget(
  input: MockBudgetInput,
  by: string | null,
  distanceSuggestion: Readonly<Record<string, number>> = {},
) {
  const batches = Array.from({ length: input.batches }, (_, k) =>
    priceBatch(
      k + 1,
      input.lines.reduce((sum, line) => sum + (line.batchCartons[k] ?? 0), 0),
    ),
  );
  const notPriced = batches.find((batch) => batch.status === "NOT_PRICED");
  const estimatedCost = notPriced
    ? null
    : batches.reduce((sum, b) => sum + (b.costExclVat ?? 0), 0);
  const budget =
    estimatedCost === null ? null : Math.round((estimatedCost * (100 + CONTINGENCY)) / 100);
  const volume = input.lines.reduce((sum, line) => sum + line.cartons * CARTON_M3, 0);
  const lines = input.lines.map((line) => {
    const share = budget === null ? null : (budget * CARTON_M3 * line.cartons) / volume;
    return {
      ...line,
      cartonVolumeM3: CARTON_M3,
      volumeM3: round(line.cartons * CARTON_M3, 4),
      estimable: true,
      budgetShare: share === null ? null : round(share, 4),
      budgetPerCarton: budget === null ? null : round((budget * CARTON_M3) / volume, 4),
      budgetSurchargePerCarton:
        budget === null ? null : Math.ceil(round((budget * CARTON_M3) / volume, 6)),
      suggestedSurchargePerCarton: distanceSuggestion[line.sku] ?? null,
    };
  });
  const suggestedFee = lines.every((l) => l.suggestedSurchargePerCarton !== null)
    ? lines.reduce((sum, l) => sum + (l.suggestedSurchargePerCarton ?? 0) * l.cartons, 0)
    : null;
  return {
    estimateId: input.quoteId ? crypto.randomUUID() : null,
    quoteId: input.quoteId,
    computedAt: new Date().toISOString(),
    computedByName: by,
    originWarehouseId: input.originWarehouseId,
    deliveryProvinceCode: input.provinceCode,
    // BE chỉ trả PROVINCE_ONLY (chưa có địa chỉ) hoặc UNKNOWN (có địa chỉ)
    routeKind: input.hasAddress ? "UNKNOWN" : "PROVINCE_ONLY",
    contingencyPercent: CONTINGENCY,
    status: notPriced ? "NOT_PRICED" : "PRICED",
    notPricedReason: notPriced?.notPricedReason ?? null,
    totals: {
      cartons: input.lines.reduce((s, l) => s + l.cartons, 0),
      volumeM3: round(volume, 4),
      weightKg: input.lines.reduce((s, l) => s + l.cartons, 0) * CARTON_KG,
      missing: [],
    },
    batches,
    estimatedCost,
    budget,
    lines,
    suggestedFee,
    suggestedDifference: suggestedFee === null || budget === null ? null : suggestedFee - budget,
    fingerprint: budgetKey(input),
  };
}

export type MockBudget = ReturnType<typeof computeBudget>;
type MockDistanceFee = Omit<
  ReturnType<typeof mockDistanceFee>,
  "bands" | "suggestedSurchargePerCarton"
>;
type MockSnapshot = Record<string, unknown> & { revision: number };

const latest = new Map<string, MockBudget>();
const sent = new Map<string, MockSnapshot[]>();

const latestDistance = new Map<string, MockDistanceFee>();

export function rememberBudget(
  budget: MockBudget & { distanceShippingFee?: MockDistanceFee },
): void {
  if (!budget.quoteId) return;
  latest.set(budget.quoteId, budget);
  if (budget.distanceShippingFee) latestDistance.set(budget.quoteId, budget.distanceShippingFee);
}

/**
 * `QuoteResponse.shippingFeeDetail` (pricing round 2): the distance fee of the newest run, each batch with what the
 * offer charges for it (`chargedFee` = Σ surcharge × the line's cartons in the batch) and `roundingDifference` =
 * shippingFee − distanceFee (the per-carton surcharges round up, so the charge is at least the fee computed).
 */
export function shippingFeeDetailOf(quote: MockQuote) {
  const distance = latestDistance.get(quote.id);
  if (!distance) return null;
  const derived = quote.lines.every((line) => line.shippingSurchargePerCarton != null);
  const shippingFee = derived ? feeOf(quote) : null;
  const chargedOf = (k: number) =>
    quote.lines.reduce(
      (sum, line) => sum + (line.shippingSurchargePerCarton ?? 0) * (line.batchCartons?.[k] ?? 0),
      0,
    );
  return {
    ...distance,
    batches: distance.batches.map((batch, k) => ({
      ...batch,
      chargedFee: derived && quote.lines.every((l) => l.batchCartons) ? chargedOf(k) : null,
    })),
    revision: quote.revision,
    sent: quote.status !== "DRAFT",
    distanceFee: distance.fee,
    shippingFee,
    computedAt: null,
    roundingDifference:
      shippingFee !== null && distance.fee !== null ? shippingFee - distance.fee : null,
  };
}

export const latestBudgetOf = (quoteId: string): MockBudget | undefined => latest.get(quoteId);

/** The fee the quote carries: its SHIPPING_FEE line, else 0. */
const feeOf = (quote: MockQuote) =>
  quote.fees.find((fee) => fee.kind === "SHIPPING_FEE")?.amount ?? 0;

const difference = (fee: number, budget: number | null) =>
  budget === null
    ? { difference: null, differencePercent: null }
    : {
        difference: fee - budget,
        differencePercent: budget > 0 ? round(((fee - budget) * 100) / budget, 2) : null,
      };

/** `QuoteResponse.freight` (Q2): the newest run and whether it still matches the offer. */
export function freightOf(quote: MockQuote) {
  const run = latest.get(quote.id);
  if (!run) return null;
  const fee = feeOf(quote);
  return {
    estimateId: run.estimateId,
    matchesOffer: run.fingerprint === offerKey(quote),
    status: run.status,
    notPricedReason: run.notPricedReason,
    routeKind: run.routeKind,
    contingencyPercent: run.contingencyPercent,
    estimatedCost: run.estimatedCost,
    budget: run.budget,
    suggestedFee: run.suggestedFee,
    fee,
    ...difference(fee, run.budget),
    computedAt: run.computedAt,
    computedByName: run.computedByName,
  };
}

/** §1.8: the snapshot a send appends (append-only), from the matching run. */
export function recordSentSnapshot(quote: MockQuote, by: string | null): void {
  const run = latest.get(quote.id);
  const fee = feeOf(quote);
  const snapshot: MockSnapshot = {
    revision: quote.revision,
    plannedDeliveryBatches: quote.plannedDeliveryBatches ?? 1,
    sentAt: quote.sentAt ?? new Date().toISOString(),
    sentByName: by,
    ...(run
      ? {
          method: "BUDGET",
          totals: run.totals,
          status: run.status,
          notPricedReason: run.notPricedReason,
          routeKind: run.routeKind,
          contingencyPercent: run.contingencyPercent,
          estimatedCost: run.estimatedCost,
          budget: run.budget,
          batches: run.batches,
          lines: run.lines,
          shippingFee: fee,
          surcharges: quote.lines.map((line) => ({
            sku: line.sku,
            cartons: line.cartons,
            surchargePerCarton: line.shippingSurchargePerCarton ?? null,
            lineFee: (line.shippingSurchargePerCarton ?? 0) * line.cartons,
          })),
          ...difference(fee, run.budget),
        }
      : {}),
  };
  sent.set(quote.id, [snapshot, ...(sent.get(quote.id) ?? [])]);
}

/** Q4 `GET /quotes/{id}/shipping-estimates`. */
export const estimatesOf = (quoteId: string) => ({
  latestBudget: latest.get(quoteId) ?? null,
  sent: sent.get(quoteId) ?? [],
});

/** Reads a request line's typed split, else the even split (§1.2: absent → even). */
export function splitOf(raw: unknown, cartons: number, batches: number): number[] {
  return Array.isArray(raw) && raw.length > 0
    ? raw.map((value) => (typeof value === "number" ? value : Number(text(value)) || 0))
    : even(cartons, batches);
}

/** Test helper: forget every run and snapshot. */
export function resetMockBudgets(): void {
  latest.clear();
  latestDistance.clear();
  sent.clear();
}
