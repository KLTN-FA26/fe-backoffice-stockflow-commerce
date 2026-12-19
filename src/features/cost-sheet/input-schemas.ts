/**
 * Cost sheets — Input layer of the SKU's own band (form values → request body), copied from the BE's own rules:
 * `MarginPair` (0 ≤ min ≤ target ≤ 1000, two decimals), `SkuMarginBand.set` (a reason, ≤ 500). One pair for the whole
 * sheet: a sheet entered per pricing request has one cost (18/12/2026), so per-break pairs are gone; an old sheet's
 * per-break pairs are shown, never typed. The cost entry's own input is `costing-input.ts`.
 */

import { z } from "zod";

import { COST_SHEET_LIMITS as L, MARGIN_OVERRIDE_LABELS as M } from "@/constants/labels-cost-sheet";

/** `MarginPair.percent`: ≥ 0, at most two decimals (numeric(6,2)); a comma is the Vietnamese decimal mark. */
const PERCENT = /^\d{1,4}([.,]\d{1,2})?$/;

export const percentOf = (raw: string) => Number(raw.trim().replace(",", "."));

/* ── Margin override ────────────────────────────────────────────────── */

export interface OverrideFormValues {
  min: string;
  target: string;
  reason: string;
}

/** `CostSheetRequests.Override`. */
export interface OverrideBody {
  version?: number;
  minMarkupPercent?: number;
  targetMarkupPercent?: number;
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
    reason: z.string(),
  })
  .superRefine((form, ctx) => {
    checkPair(form.min, form.target, [], ctx);
    const reason = form.reason.trim();
    if (reason === "" || reason.length > L.textMax)
      ctx.addIssue({ code: "custom", path: ["reason"], message: M.err.reason });
  });

export function toOverrideBody(
  form: OverrideFormValues,
  version: number | undefined,
): OverrideBody {
  return {
    ...(version === undefined ? {} : { version }),
    minMarkupPercent: percentOf(form.min),
    targetMarkupPercent: percentOf(form.target),
    reason: form.reason.trim(),
  };
}
