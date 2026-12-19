/**
 * Cost entry of one pricing request — Input layer (form values → `EnterCosts` body, HOP-DONG-API §4.2), with the BE's
 * own rules: every line once, a whole VND per piece ≥ 1 (freight included), validity a day ≥ today (blank = the policy's
 * days), note ≤ 500. Money stays a string of digits until serialised ("95.000" typed by a Vietnamese user is 95 thousand).
 */

import { z } from "zod";

import { COSTING_LABELS as L, COSTING_LIMITS } from "@/constants/labels-cost-pricing";

import type { CostingFacts } from "./types";

const DIGITS = /^\d+$/;

export interface CostEntryFormValues {
  validUntil: string;
  note: string;
  lines: { lineId: string; sku: string; unitCost: string }[];
}

/** `EnterCosts`. */
export interface EnterCostsBody {
  version: number;
  validUntil?: string;
  note?: string;
  lines: { lineId: string; unitCost: number }[];
}

/** One row per line of the request, in its order, cost blank. */
export function emptyCostEntry(facts: Pick<CostingFacts, "lines">): CostEntryFormValues {
  return {
    validUntil: "",
    note: "",
    lines: [...facts.lines]
      .sort((a, b) => a.lineNo - b.lineNo)
      .map((line) => ({ lineId: line.lineId, sku: line.sku, unitCost: "" })),
  };
}

export function toEnterCostsBody(form: CostEntryFormValues, version: number): EnterCostsBody {
  const note = form.note.trim();
  return {
    version,
    ...(form.validUntil ? { validUntil: form.validUntil } : {}),
    ...(note ? { note } : {}),
    lines: form.lines.map((l) => ({ lineId: l.lineId, unitCost: Number(l.unitCost.trim()) })),
  };
}

/** `today` is the Vietnam day: a validity ending before it would leave the quote with no cost. */
export function costEntryFormSchema(today: string) {
  return z
    .object({
      validUntil: z.string(),
      note: z.string(),
      lines: z.array(z.object({ lineId: z.string(), sku: z.string(), unitCost: z.string() })),
    })
    .superRefine((form, ctx) => {
      const issue = (path: (string | number)[], message: string) =>
        ctx.addIssue({ code: "custom", path, message });
      form.lines.forEach((line, i) => {
        const cost = line.unitCost.trim();
        if (!DIGITS.test(cost))
          issue(["lines", i, "unitCost"], cost === "" ? L.err.unitCost : L.err.digitsOnly);
        else if (
          Number(cost) < 1 ||
          cost.replace(/^0+/, "").length > COSTING_LIMITS.unitCostDigitsMax
        )
          issue(["lines", i, "unitCost"], L.err.unitCost);
      });
      if (form.validUntil && form.validUntil < today) issue(["validUntil"], L.err.untilBeforeToday);
      if (form.note.trim().length > COSTING_LIMITS.noteMax) issue(["note"], L.err.note);
    });
}
