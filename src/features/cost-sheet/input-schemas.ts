/**
 * Cost sheets — Input layer (form values → request body), copied from the BE's own rules so the form refuses what the
 * BE would: `CostSheet.enter` (1–10 breaks, distinct carton counts, validity window), `CostBreak` (1–1,000,000 cartons,
 * whole VND above 0), `MarginPair` (0 ≤ min ≤ target ≤ 1000, two decimals), `SkuMarginBand.set` (a reason, ≤ 500),
 * `CostRequestRequests.Ask` (1–20 counts, each ≥ 1). Inputs stay strings until serialised: "95.000" typed by a
 * Vietnamese user means 95 thousand, so only digits are accepted for money.
 */

import { z } from "zod";

import { ASK_COST_LABELS as A } from "@/constants/labels-cost-request";
import {
  COST_SHEET_FORM_LABELS as F,
  COST_SHEET_LIMITS as L,
  MARGIN_OVERRIDE_LABELS as M,
} from "@/constants/labels-cost-sheet";

const DIGITS = /^\d+$/;
/** BE normalises a SKU (strip + upper case), `ck_variants_sku`. */
const SKU = /^[A-Z0-9][A-Z0-9._-]{0,63}$/;
/** `MarginPair.percent`: ≥ 0, at most two decimals (numeric(6,2)); a comma is the Vietnamese decimal mark. */
const PERCENT = /^\d{1,4}([.,]\d{1,2})?$/;

export const normalizeSku = (raw: string) => raw.trim().toUpperCase();
export const percentOf = (raw: string) => Number(raw.trim().replace(",", "."));

export interface CostBreakFormValue {
  minCartons: string;
  unitCost: string;
}

export interface CostSheetFormValues {
  sku: string;
  validFrom: string;
  validUntil: string;
  breaks: CostBreakFormValue[];
  note: string;
  /** The sheet copied into the form ("Chép từ mã khác"), sent as `sourceSheetId`. */
  sourceSheetId: string | null;
  sourceSku: string | null;
}

export const emptyBreak = (): CostBreakFormValue => ({ minCartons: "", unitCost: "" });

export const emptyCostSheetForm = (sku = ""): CostSheetFormValues => ({
  sku,
  validFrom: "",
  validUntil: "",
  breaks: [emptyBreak()],
  note: "",
  sourceSheetId: null,
  sourceSku: null,
});

/** `CostSheetRequests.Enter`. */
export interface CostSheetEnterBody {
  sku: string;
  validFrom?: string;
  validUntil?: string;
  breaks: { minCartons: number; unitCost: number }[];
  sourceSheetId?: string;
  note?: string;
}

/** Form → body, breaks in the order typed (the BE sorts); blank dates left to the policy. */
export function toEnterBody(form: CostSheetFormValues): CostSheetEnterBody {
  const note = form.note.trim();
  return {
    sku: normalizeSku(form.sku),
    ...(form.validFrom ? { validFrom: form.validFrom } : {}),
    ...(form.validUntil ? { validUntil: form.validUntil } : {}),
    breaks: form.breaks.map((b) => ({
      minCartons: Number(b.minCartons.trim()),
      unitCost: Number(b.unitCost.trim()),
    })),
    ...(form.sourceSheetId ? { sourceSheetId: form.sourceSheetId } : {}),
    ...(note ? { note } : {}),
  };
}

/**
 * The form's rules. `today` is the Vietnam day: a sheet starting later would price quotes before it starts, one ending
 * earlier would leave the SKU with no cost (`CostSheet.requireValidity`).
 */
export function costSheetFormSchema(today: string) {
  return z
    .object({
      sku: z.string(),
      validFrom: z.string(),
      validUntil: z.string(),
      breaks: z.array(z.object({ minCartons: z.string(), unitCost: z.string() })),
      note: z.string(),
      sourceSheetId: z.string().nullable(),
      sourceSku: z.string().nullable(),
    })
    .superRefine((form, ctx) => {
      const issue = (path: (string | number)[], message: string) =>
        ctx.addIssue({ code: "custom", path, message });
      if (!SKU.test(normalizeSku(form.sku))) issue(["sku"], F.err.sku);
      if (form.breaks.length < 1 || form.breaks.length > L.breaksMax)
        issue(["breaks"], F.err.breaksCount);
      const seen = new Map<number, number>();
      form.breaks.forEach((b, i) => {
        const qty = b.minCartons.trim();
        const n = DIGITS.test(qty) ? Number(qty) : Number.NaN;
        if (!Number.isInteger(n) || n < 1 || n > L.minCartonsMax)
          issue(["breaks", i, "minCartons"], F.err.minCartons);
        else if (seen.has(n)) issue(["breaks", i, "minCartons"], F.err.duplicate);
        else seen.set(n, i);
        const cost = b.unitCost.trim();
        if (!DIGITS.test(cost))
          issue(["breaks", i, "unitCost"], cost === "" ? F.err.unitCost : F.err.digitsOnly);
        else if (Number(cost) <= 0 || cost.replace(/^0+/, "").length > L.unitCostDigitsMax)
          issue(["breaks", i, "unitCost"], F.err.unitCost);
      });
      if (form.validFrom && form.validFrom > today) issue(["validFrom"], F.err.fromAfterToday);
      if (form.validUntil && form.validUntil < today) issue(["validUntil"], F.err.untilBeforeToday);
      else if (form.validUntil && form.validFrom && form.validUntil < form.validFrom)
        issue(["validUntil"], F.err.untilBeforeFrom);
      if (form.note.trim().length > L.textMax) issue(["note"], F.err.note);
    });
}

/* ── Margin override ────────────────────────────────────────────────── */

export interface OverrideFormValues {
  min: string;
  target: string;
  /** Per-break pairs; blank = the break takes the band's pair. */
  breaks: { minCartons: number; min: string; target: string }[];
  reason: string;
}

/** `CostSheetRequests.Override`. */
export interface OverrideBody {
  version?: number;
  minMarkupPercent?: number;
  targetMarkupPercent?: number;
  breaks?: { minCartons: number; min: number; target: number }[];
  reason: string;
  keptFromOverrideId?: string;
}

function checkPair(min: string, target: string, path: (string | number)[], ctx: z.RefinementCtx) {
  const ok = (v: string) => PERCENT.test(v.trim()) && percentOf(v) <= L.markupMax;
  if (!ok(min)) ctx.addIssue({ code: "custom", path: [...path, "min"], message: M.err.percent });
  if (!ok(target))
    ctx.addIssue({ code: "custom", path: [...path, "target"], message: M.err.percent });
  if (ok(min) && ok(target) && percentOf(min) > percentOf(target))
    ctx.addIssue({ code: "custom", path: [...path, "min"], message: M.err.minAboveTarget });
}

export const overrideFormSchema = z
  .object({
    min: z.string(),
    target: z.string(),
    breaks: z.array(z.object({ minCartons: z.number(), min: z.string(), target: z.string() })),
    reason: z.string(),
  })
  .superRefine((form, ctx) => {
    checkPair(form.min, form.target, [], ctx);
    form.breaks.forEach((b, i) => {
      if (b.min.trim() === "" && b.target.trim() === "") return;
      checkPair(b.min, b.target, ["breaks", i], ctx);
    });
    const reason = form.reason.trim();
    if (reason === "" || reason.length > L.textMax)
      ctx.addIssue({ code: "custom", path: ["reason"], message: M.err.reason });
  });

export function toOverrideBody(
  form: OverrideFormValues,
  version: number | undefined,
): OverrideBody {
  const breaks = form.breaks
    .filter((b) => b.min.trim() !== "" || b.target.trim() !== "")
    .map((b) => ({ minCartons: b.minCartons, min: percentOf(b.min), target: percentOf(b.target) }));
  return {
    ...(version === undefined ? {} : { version }),
    minMarkupPercent: percentOf(form.min),
    targetMarkupPercent: percentOf(form.target),
    ...(breaks.length > 0 ? { breaks } : {}),
    reason: form.reason.trim(),
  };
}

/* ── Ask for a cost ─────────────────────────────────────────────────── */

/** "10, 50, 100" → [10, 50, 100] (distinct, ascending); null when any entry is not a whole number ≥ 1. */
export function parseCartonCounts(raw: string): number[] | null {
  const parts = raw.split(/[,;\s]+/).filter((p) => p !== "");
  if (parts.length === 0 || parts.some((p) => !DIGITS.test(p) || Number(p) < 1)) return null;
  const counts = [...new Set(parts.map(Number))].sort((a, b) => a - b);
  return counts.length > L.askCountsMax ? null : counts;
}

export const askFormSchema = z.object({
  cartons: z.string().refine((raw) => parseCartonCounts(raw) !== null, { message: A.err.cartons }),
});
