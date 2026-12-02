"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatNumber } from "@/lib/format/number";
import {
  batchTotals,
  effectiveSplit,
  emptyBatches,
  plannedBatchesOf,
  wholeOf,
} from "@/features/quote/shipping-estimate-rules";
import { Card } from "@/components/shared/Card";

import { BatchGridRow, STICKY_LINE_CELL } from "./BatchGridRow";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const G = QUOTE_FORM_LABELS.batchGrid;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
const TH = "px-2 py-1.5 font-medium whitespace-nowrap";
const TD = "px-2 py-1.5 align-top";

/** What is wrong with one line's split right now (§1.2 rules 1–2), or null. */
function lineProblem(cells: readonly string[], cartons: number | null, batches: number) {
  if (cells.length === 0) return null;
  if (cells.length !== batches) return G.countMismatch(cells.length, batches);
  const split = effectiveSplit({ batchCartons: cells }, batches);
  if (split === null) return G.cellInvalid;
  const sum = split.reduce((total, value) => total + value, 0);
  return cartons !== null && sum !== cartons ? G.sumMismatch(sum, cartons) : null;
}

/**
 * VC-10 (14 BR-33 sửa 2026-12-01, HOP-DONG-API §1.2): cartons of each line in each planned batch — the even split by
 * default (a line with no typed cell keeps following its cartons), any cell typed over, "Chia đều" puts a line back.
 * Row sums and batch totals are shown live; a line whose batches do not add up to its cartons, or a batch left without a
 * carton, is named at once (the BE refuses both with 400). Shown only with two batches or more. Twenty batches do not
 * fit a form column: the grid scrolls sideways with the line column pinned.
 */
export function QuoteBatchCartonsGrid({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const [lines, batchesText] = useWatch({
    control: form.control,
    name: ["lines", "plannedDeliveryBatches"],
  });
  const batches = plannedBatchesOf(batchesText);
  if (batches <= 1 || !lines?.length) return null;
  const rows = lines.map((line, index) => {
    const cartons = wholeOf(line.cartons);
    const cells = line.batchCartons ?? [];
    const split = effectiveSplit(line, batches) ?? [];
    const shown = cells.length === batches ? cells : split.map(String);
    return { index, line, cartons, shown, split, problem: lineProblem(cells, cartons, batches) };
  });
  const totals = batchTotals(
    rows.filter((row) => row.cartons !== null).map((row) => row.split),
    batches,
  );
  const empty = emptyBatches(totals);
  const batchEmptyText = G.batchEmpty(empty.join(", "));
  const batchError = form.formState.errors.plannedDeliveryBatches?.message;
  const setCell = (index: number, k: number, value: string) => {
    const row = rows[index];
    if (!row) return;
    const next = [...row.shown];
    next[k] = value;
    form.setValue(`lines.${index}.batchCartons`, next, { shouldDirty: true });
  };
  const columns = Array.from({ length: batches }, (_, k) => k + 1);

  return (
    <Card className="space-y-2">
      <section aria-labelledby="quote-batch-grid-title" className="space-y-2">
        <h2 id="quote-batch-grid-title" className="text-ink-primary text-sm font-semibold">
          {G.title}
        </h2>
        <p className="text-ink-tertiary text-xs">{G.hint}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-[0.8125rem]">
            <caption className="sr-only">{G.title}</caption>
            <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
              <tr>
                <th scope="col" className={`${TH} ${STICKY_LINE_CELL} bg-bg-subtle`}>
                  {G.line}
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  {G.cartons}
                </th>
                {columns.map((n) => (
                  <th key={n} scope="col" className={`${TH} text-right`}>
                    {G.batch(n)}
                  </th>
                ))}
                <th scope="col" className={TH}>
                  <span className="sr-only">{G.evenSplit}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--table-line)">
              {rows.map((row) => (
                <BatchGridRow
                  key={row.index}
                  lineNo={row.index + 1}
                  sku={row.line.sku}
                  cartons={row.cartons}
                  cells={row.shown}
                  problem={row.problem}
                  typed={(row.line.batchCartons ?? []).length > 0}
                  onCell={(k, value) => setCell(row.index, k, value)}
                  onEvenSplit={() =>
                    form.setValue(`lines.${row.index}.batchCartons`, [], { shouldDirty: true })
                  }
                />
              ))}
            </tbody>
            <tfoot className="border-t border-(--table-line)">
              <tr>
                <th
                  scope="row"
                  colSpan={2}
                  className={`${TD} ${STICKY_LINE_CELL} bg-bg-surface text-ink-secondary text-left font-medium`}
                >
                  {G.batchTotals}
                </th>
                {totals.map((total, k) => (
                  <td
                    key={k}
                    className={`${TD} text-right font-semibold ${MONO} ${empty.includes(k + 1) ? "text-danger" : "text-ink-primary"}`}
                  >
                    {formatNumber(total)}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        {/* Said once: the batch count's own error already carries it after a save attempt. */}
        {empty.length > 0 && batchEmptyText !== batchError && (
          <p role="alert" className="text-danger text-xs">
            {batchEmptyText}
          </p>
        )}
      </section>
    </Card>
  );
}
