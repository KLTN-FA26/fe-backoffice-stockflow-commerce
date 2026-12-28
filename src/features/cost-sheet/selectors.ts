/** Cost sheets and the costing of a pricing request — pure helpers (no side effects), unit-tested. */

import { COST_SHEET_ORIGIN_LABELS } from "@/constants/labels-quote-costing";
import { formatDecimal } from "@/lib/format";

import type { OverrideFormValues } from "./input-schemas";
import type {
  CopyCandidate,
  CostingFacts,
  CostSheet,
  CostSheetHistoryEntry,
  PlainCostBreak,
} from "./types";

/** A percent as typed and shown: 25 → "25", 12.5 → "12,5" (vi-VN, at most two decimals). */
export const percentText = (n: number) => formatDecimal(n, 2);

/** The warehouses printing every line: one of them prints and ships the whole order (ADR-0023), else none can take it. */
export function warehousesPrintingAll(
  lines: readonly Pick<CostingFacts["lines"][number], "warehouses">[],
): CostingFacts["warehouses"] {
  const [first, ...rest] = lines;
  if (!first) return [];
  return first.warehouses.filter((warehouse) =>
    rest.every((line) => line.warehouses.some((other) => other.id === warehouse.id)),
  );
}

export function breaksAscending<T extends { minCartons: number }>(breaks: readonly T[]): T[] {
  return [...breaks].sort((a, b) => a.minCartons - b.minCartons);
}

/**
 * The sheet `current` replaced: in the SKU's sheets (newest first, `GET /customer-skus/{sku}/cost-sheets`), the one
 * entered just before it, if it is SUPERSEDED. The view has no `supersededById`; a SKU's sheets supersede one another
 * in the order they are entered (CostSheetService.enter / extend), so the next older one is it.
 */
export function previousSheetOf(
  sheets: readonly CostSheet[],
  current: CostSheet,
): CostSheet | null {
  const ordered = [...sheets].sort((a, b) =>
    a.enteredAt < b.enteredAt ? 1 : a.enteredAt > b.enteredAt ? -1 : 0,
  );
  const index = ordered.findIndex((s) => s.id === current.id);
  const previous = index >= 0 ? ordered[index + 1] : undefined;
  return previous && previous.status === "SUPERSEDED" ? previous : null;
}

/**
 * The one cost of a sheet entered per pricing request (one break, `minCartons` 1, HOP-DONG-API §4.4); null for an old
 * per-SKU sheet with several breaks, which is shown read-only as its list of breaks.
 */
export function singleBreakOf<T extends { minCartons: number }>(breaks: readonly T[]): T | null {
  return breaks.length === 1 ? (breaks[0] ?? null) : null;
}

/**
 * The cost of `cartons` on a sheet's breaks: the largest break at or below the count (`CostSheet.costAt`), else the
 * lowest break - the "Lần trước" hint of the cost entry reads a historic sheet this way.
 */
export function costAtCartons(breaks: readonly PlainCostBreak[], cartons: number): number | null {
  const ordered = breaksAscending(breaks);
  const at = ordered.filter((b) => b.minCartons <= cartons).at(-1) ?? ordered[0];
  return at ? at.unitCost : null;
}

/**
 * The SKU's own latest cost for a line, as digits for the form; null when it was never costed. The candidates also carry
 * the other SKUs drawn on the same variant, other customers' included: their costs are not this product's "Lần trước".
 */
export function lastCostOf(
  candidates: readonly CopyCandidate[],
  sku: string,
  cartons: number,
): string | null {
  const latest = candidates
    .filter((candidate) => candidate.sku === sku)
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
  const cost = latest ? costAtCartons(latest.breaks, cartons) : null;
  return cost === null ? null : String(Math.round(cost));
}

/** The label of a cost origin, the code itself when the BE sends one this screen does not know yet. */
export const costOriginLabel = (origin: string): string =>
  (COST_SHEET_ORIGIN_LABELS as Readonly<Record<string, string>>)[origin] ?? origin;

/** The override dialog's start: the band the sheet has, else its first break's pair (what it follows now). */
export function overrideFormDefaults(sheet: CostSheet): OverrideFormValues {
  const own = sheet.override;
  const first = breaksAscending(sheet.breaks)[0]?.band;
  return {
    min: percentText(own?.minMarkupPercent ?? first?.minMarkupPercent ?? 0),
    target: percentText(own?.targetMarkupPercent ?? first?.targetMarkupPercent ?? 0),
    reason: own?.reason ?? "",
  };
}

/** "25% → 30% / 40% → 45%" of a BAND line; empty for a COST line. */
export function historyPairText(entry: CostSheetHistoryEntry): string {
  if (entry.kind !== "BAND") return "";
  const pair = (min?: number | null, target?: number | null) =>
    min == null || target == null ? "—" : `${percentText(min)}% – ${percentText(target)}%`;
  return `${pair(entry.minBefore, entry.targetBefore)} → ${pair(entry.minAfter, entry.targetAfter)}`;
}

/** Days left of a VALID sheet relative to `today` (both `YYYY-MM-DD`). */
export function daysBetween(today: string, until: string): number {
  return Math.round(
    (Date.parse(`${until}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
}
