/**
 * Shipping fee of a quote — pure rules mirrored from the BE `FreightBudgetMath` (HOP-DONG-API shipping-fee-2026-12-01
 * §1.2, §1.6), so the form shows at once what the server will compute on save; the server's figures stay the official
 * ones.
 */

import { QUOTE_BATCHES_MAX, QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { formatFixed, formatNumber } from "@/lib/format/number";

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
 * The delivery batches an estimate was made for: the longest "Số thùng từng đợt" of its lines (every line carries one
 * count per batch, §1.2), at least 1. The response has no batch list since the vehicle budget was dropped (2026-12-05).
 */
export function estimateBatchCount(lines: readonly { batchCartons: readonly number[] }[]): number {
  return lines.reduce((count, line) => Math.max(count, line.batchCartons.length), 1);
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
