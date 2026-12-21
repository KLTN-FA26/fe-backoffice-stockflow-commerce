/** Cost sheets and cost requests — pure helpers (no side effects), unit-tested. */

import { COST_SHEET_LIMITS as L } from "@/constants/labels-cost-sheet";
import { formatDecimal, formatNumber } from "@/lib/format";

import { emptyCostSheetForm } from "./input-schemas";

import type { CostSheetFormValues, OverrideFormValues } from "./input-schemas";
import type {
  CopyCandidate,
  CostRequest,
  CostSheet,
  CostSheetHistoryEntry,
  PlainCostBreak,
} from "./types";

/** A percent as typed and shown: 25 → "25", 12.5 → "12,5" (vi-VN, at most two decimals). */
export const percentText = (n: number) => formatDecimal(n, 2);

/** "10, 50, 100" in the order given (counts are kept ascending by the BE). */
export const cartonsText = (counts: readonly number[]) => counts.map(formatNumber).join(", ");

/** Sources of a cost request that read the same on the queue (kind, who, cartons, withdrawn or not), shown once. */
export interface SourceLine {
  key: string;
  source: CostRequest["sources"][number];
  /** How many sources read this way (a Sales asking twice for the same cartons); the newest stands for them. */
  count: number;
}

/**
 * The queue's source lines: what differs between two sources is said (who, the cartons each asks, when), and sources
 * that would read alike collapse into one with a count - one request asked twice by the same Sales showed the same line
 * twice. Newest first.
 */
export function sourceLines(sources: CostRequest["sources"]): SourceLine[] {
  const groups = new Map<string, SourceLine>();
  const newestFirst = [...sources].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  for (const source of newestFirst) {
    const key = [
      source.kind,
      source.requestedBy ?? source.requestedByName ?? "",
      cartonsText([...source.cartons].sort((a, b) => a - b)),
      source.withdrawnAt ? "withdrawn" : "live",
    ].join("|");
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { key, source, count: 1 });
  }
  return [...groups.values()];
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

/** Breaks into form rows, costs as digits (whole VND). */
const toRows = (breaks: readonly PlainCostBreak[]) =>
  breaksAscending(breaks).map((b) => ({
    minCartons: String(b.minCartons),
    unitCost: String(Math.round(b.unitCost)),
  }));

/** "Chép từ mã khác": the candidate's breaks fill the form; its id is sent as `sourceSheetId`. Nothing is saved. */
export function formWithCandidate(
  form: CostSheetFormValues,
  candidate: CopyCandidate,
): CostSheetFormValues {
  return {
    ...form,
    breaks: toRows(candidate.breaks).slice(0, L.breaksMax),
    sourceSheetId: candidate.sheetId,
    sourceSku: candidate.sku,
  };
}

/**
 * The form of one SKU of a quote request (T3b): the newest sheet's breaks with their costs, then each count asked that
 * is not a break yet with its cost blank — the Accountant types what is missing. At most 10 rows (the BE's limit).
 */
export function formForRequest(
  sku: string,
  asked: readonly number[],
  current: { breaks: readonly PlainCostBreak[] } | null | undefined,
): CostSheetFormValues {
  const rows = current ? toRows(current.breaks) : [];
  const known = new Set(rows.map((r) => r.minCartons));
  for (const count of [...asked].sort((a, b) => a - b)) {
    if (!known.has(String(count))) rows.push({ minCartons: String(count), unitCost: "" });
  }
  const breaks = breaksAscending(rows.map((r) => ({ ...r, minCartons: Number(r.minCartons) })))
    .map((r) => ({ minCartons: String(r.minCartons), unitCost: r.unitCost }))
    .slice(0, L.breaksMax);
  return {
    ...emptyCostSheetForm(sku),
    breaks: breaks.length > 0 ? breaks : emptyCostSheetForm().breaks,
  };
}

/** The override dialog's start: the band the sheet has, else its first break's pair (what it follows now). */
export function overrideFormDefaults(sheet: CostSheet): OverrideFormValues {
  const own = sheet.override;
  const first = breaksAscending(sheet.breaks)[0]?.band;
  const pairOf = (minCartons: number) => own?.breaks.find((b) => b.minCartons === minCartons);
  return {
    min: percentText(own?.minMarkupPercent ?? first?.minMarkupPercent ?? 0),
    target: percentText(own?.targetMarkupPercent ?? first?.targetMarkupPercent ?? 0),
    breaks: breaksAscending(sheet.breaks).map((b) => {
      const pair = pairOf(b.minCartons);
      return {
        minCartons: b.minCartons,
        min: pair ? percentText(pair.minMarkupPercent) : "",
        target: pair ? percentText(pair.targetMarkupPercent) : "",
      };
    }),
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
