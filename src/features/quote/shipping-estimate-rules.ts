/**
 * Shipping fee of a quote — pure rules mirrored from the BE `FreightBudgetMath` (HOP-DONG-API shipping-fee-2026-12-01
 * §1.2, §1.6), so the form shows at once what the server will compute on save; the server's figures stay the official
 * ones. Also the readers of the snapshots sent before the budget (vehicles per type, QUYET-DINH B9).
 */

import { QUOTE_BATCHES_MAX, QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { formatFixed, formatNumber } from "@/lib/format/number";

import type { VehicleOption } from "./types";

const INT = /^\d+$/;

/** A form text as a whole number ≥ 0, else null. */
export function wholeOf(text: string | undefined): number | null {
  const value = (text ?? "").trim();
  return INT.test(value) ? Number(value) : null;
}

/** The planned batch count the form holds: 1..20, else 1 (the BE stores 1 when absent, §1.2 rule 4). */
export function plannedBatchesOf(value: string | undefined): number {
  const n = wholeOf(value) ?? 1;
  return n >= 1 && n <= QUOTE_BATCHES_MAX ? n : 1;
}

/**
 * §1.2 default (even) split, VC-10: `base = c / N`, `extra = c mod N`; batch k (1-based) gets `base + 1` while
 * `k ≤ extra`. 7 cartons over 3 batches → [3, 2, 2]; 300 over 2 → [150, 150].
 */
export function defaultBatchSplit(cartons: number, batches: number): number[] {
  const n = Math.max(1, Math.trunc(batches));
  const c = Math.max(0, Math.trunc(cartons));
  const base = Math.floor(c / n);
  const extra = c % n;
  return Array.from({ length: n }, (_, k) => base + (k < extra ? 1 : 0));
}

/**
 * The split a form line stands for: its typed cells, or — when it holds none (`[]`) — the even split of its cartons.
 * Null when a typed cell is not a whole number ≥ 0.
 */
export function effectiveSplit(
  line: { cartons?: string; batchCartons?: readonly string[] },
  batches: number,
): number[] | null {
  const typed = line.batchCartons ?? [];
  if (typed.length === 0) return defaultBatchSplit(wholeOf(line.cartons) ?? 0, batches);
  const values = typed.map(wholeOf);
  return values.every((value): value is number => value !== null) ? values : null;
}

/** Cartons of every batch over the quote: `Σ_i c_ik` (§1.2 rule 3). */
export function batchTotals(splits: readonly (readonly number[])[], batches: number): number[] {
  return Array.from({ length: batches }, (_, k) =>
    splits.reduce((sum, split) => sum + (split[k] ?? 0), 0),
  );
}

/** §1.2 rule 3: the batches (1-based) left without a carton — the BE refuses them (`refusal.quote.batchEmpty`). */
export function emptyBatches(totals: readonly number[]): number[] {
  return totals.flatMap((total, k) => (total >= 1 ? [] : [k + 1]));
}

/** §1.6: one line's part of the fee — surcharge per carton × proposed cartons. */
export function lineFee(surchargePerCarton: number, cartons: number): number {
  return surchargePerCarton * cartons;
}

/**
 * §1.6 VC-1 / VC-2: the SHIPPING_FEE line `F = Σ S_i × c_i`; a line without a surcharge adds nothing and is counted in
 * `missing` (a send needs every carton line's surcharge, `QUOTE_SHIPPING_SURCHARGE_MISSING`).
 */
export function shippingFee(lines: readonly { cartons: number; surcharge: number | null }[]): {
  fee: number;
  missing: number;
} {
  return lines.reduce(
    (acc, line) =>
      line.surcharge === null
        ? { ...acc, missing: acc.missing + 1 }
        : { ...acc, fee: acc.fee + lineFee(line.surcharge, line.cartons) },
    { fee: 0, missing: 0 },
  );
}

/**
 * `RoundingMode.HALF_UP` to `dp` decimals: halves go away from zero, as the BE rounds. Shifted through the decimal text
 * ("2.345e2"), not by multiplying, so 2.345 × 100 = 234.49999… does not round the wrong way.
 */
export function roundHalfUp(value: number, dp: number): number {
  const shifted = Number(`${Math.abs(value)}e${dp}`);
  const whole = Math.round(Number.isFinite(shifted) ? shifted : Math.abs(value) * 10 ** dp);
  return Math.sign(value) * Number(`${whole}e-${dp}`) || 0;
}

/**
 * §1.6 difference vs the budget (VC-2, shown and stored, never blocking): `D = F − B`, `D% = HALF_UP_2(D × 100 / B)` when
 * `B > 0`, else null. Null altogether without a budget.
 */
export function budgetDifference(
  fee: number,
  budget: number | null,
): { difference: number; percent: number | null } | null {
  if (budget === null) return null;
  const difference = fee - budget;
  return { difference, percent: budget > 0 ? roundHalfUp((difference * 100) / budget, 2) : null };
}

export function totalsText(totals: {
  cartons: number;
  volumeM3: number;
  weightKg: number;
}): string {
  return L.totals(
    formatNumber(totals.cartons),
    formatFixed(totals.volumeM3, 3),
    formatFixed(totals.weightKg, 1),
  );
}

/** What an option's vehicles would cost: vehicles × the reference rental price; null when the type has no price. */
export function vehicleOptionTotal(option: VehicleOption): number | null {
  return option.rentalPrice == null ? null : option.vehicles * option.rentalPrice;
}

/**
 * The option a legacy snapshot suggested (QUYET-DINH B9): the cheapest complete, priced option planned in time; the first
 * in the list on a tie. Null when none qualifies.
 */
export function suggestedVehicleOption(options: readonly VehicleOption[]): VehicleOption | null {
  let best: VehicleOption | null = null;
  let bestTotal = Number.POSITIVE_INFINITY;
  for (const option of options) {
    const total = vehicleOptionTotal(option);
    if (option.unplacedCartons > 0 || option.timedOut || total == null) continue;
    if (total < bestTotal) {
      best = option;
      bestTotal = total;
    }
  }
  return best;
}
