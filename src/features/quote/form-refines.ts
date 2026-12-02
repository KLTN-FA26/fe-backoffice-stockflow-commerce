/**
 * Cross-line refines of the quote form that do not fit one field: the cartons per delivery batch (VC-10). Pure; used by
 * `quoteFormSchema`.
 */

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { batchTotals, effectiveSplit, emptyBatches, wholeOf } from "./shipping-estimate-rules";

import type { z } from "zod";

const GRID = QUOTE_FORM_LABELS.batchGrid;

type SplitLine = { cartons: string; batchCartons: readonly string[] };

/**
 * VC-10 — 14 BR-33 (sửa 2026-12-01), HOP-DONG-API §1.2 (`Quote.Offer`, `ck_quote_line_batch_cartons`): (1) một dòng gõ
 * tay có đúng N số; (2) mỗi số nguyên ≥ 0, cộng lại bằng số thùng của dòng; (3) đợt nào cũng có ít nhất một thùng trên cả
 * báo giá. BE trả 400 VALIDATION_FAILED cho cả ba.
 */
export function refineBatchSplit(
  lines: readonly SplitLine[],
  batches: number,
  ctx: z.RefinementCtx,
) {
  const splits: number[][] = [];
  lines.forEach((line, index) => {
    const cartons = wholeOf(line.cartons);
    const path = ["lines", index, "batchCartons"];
    if (line.batchCartons.length > 0 && line.batchCartons.length !== batches) {
      ctx.addIssue({
        code: "custom",
        path,
        message: GRID.countMismatch(line.batchCartons.length, batches),
      });
      return;
    }
    const split = effectiveSplit(line, batches);
    if (split === null) {
      ctx.addIssue({ code: "custom", path, message: GRID.cellInvalid });
      return;
    }
    const sum = split.reduce((total, value) => total + value, 0);
    if (cartons !== null && line.batchCartons.length > 0 && sum !== cartons)
      ctx.addIssue({ code: "custom", path, message: GRID.sumMismatch(sum, cartons) });
    if (cartons !== null) splits.push(split);
  });
  const empty = splits.length > 0 ? emptyBatches(batchTotals(splits, batches)) : [];
  if (empty.length > 0)
    ctx.addIssue({
      code: "custom",
      path: ["plannedDeliveryBatches"],
      message: GRID.batchEmpty(empty.join(", ")),
    });
}
