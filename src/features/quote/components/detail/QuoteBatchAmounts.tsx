"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { batchPlanRows } from "@/features/quote/delivery-selectors";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";
import { StatusTag } from "@/components/shared/StatusTag";
import { CELL } from "@/components/shared/column-helpers";

import type { Quote } from "@/features/quote/types";

const B = QUOTE_FORM_LABELS.batchPlan;
const HEAD = "text-ink-primary px-3 py-2 text-xs font-semibold whitespace-nowrap";
const NUMBER_TD = `px-3 py-2 text-right ${CELL.number}`;

/**
 * "Theo đợt giao" (HOP-DONG-API 2026-12-18 §6.7; owner decision 18/12/2026): the cartons of each batch, fixed by the
 * pricing request, and the indicative amount of each — "dự kiến": the binding payment plan is the contract's. Money is the
 * BE's at the last save; while a line is unpriced only the cartons show. Nothing renders for a quote with one batch and
 * no split.
 */
export function QuoteBatchAmounts({ quote, step }: { quote: Quote; step?: number }) {
  const rows = batchPlanRows(quote);
  if (rows.length === 0) return null;
  const money = (value: number | undefined) =>
    value === undefined ? <span className="text-ink-tertiary">—</span> : formatMoney(value, "VND");
  const body = (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] text-[0.8125rem]">
          <caption className="sr-only">{B.caption}</caption>
          <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
            <tr>
              <th scope="col" className={HEAD}>
                {B.batchHead}
              </th>
              <th scope="col" className={HEAD}>
                {B.deliveryDate}
              </th>
              {[B.cartons, B.goods, B.surcharge, B.plateFees, B.tax, B.total].map((label) => (
                <th key={label} scope="col" className={`${HEAD} text-right`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-(--table-line)">
            {rows.map((row) => (
              <tr key={row.batchNo}>
                <th scope="row" className="text-ink-primary px-3 py-2 text-left font-medium">
                  {B.batch(row.batchNo)}
                </th>
                <td className="text-ink-secondary px-3 py-2">
                  {row.deliveryDate ? formatDate(row.deliveryDate) : "—"}
                </td>
                <td className={NUMBER_TD}>{formatNumber(row.cartons)}</td>
                <td className={NUMBER_TD}>{money(row.amounts?.goods)}</td>
                <td className={NUMBER_TD}>{money(row.amounts?.surcharge)}</td>
                <td className={NUMBER_TD}>{money(row.amounts?.plateFees)}</td>
                <td className={NUMBER_TD}>{money(row.amounts?.tax)}</td>
                <td className={NUMBER_TD}>{money(row.amounts?.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.every((row) => row.amounts === null) && (
        <p className="text-ink-tertiary px-3 pb-3 text-xs">{B.onSave}</p>
      )}
    </>
  );
  // On the detail page a table's title sits above its own frame, as the order detail's lines (and the quote's lines and
  // history) do; inside the form it is a numbered step panel like the form's other steps.
  if (step === undefined)
    return (
      <DetailSection
        title={`${B.title} (${rows.length})`}
        actions={<StatusTag>{B.indicative}</StatusTag>}
        bare
      >
        <div className="border-border-default bg-bg-surface overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)">
          {body}
        </div>
      </DetailSection>
    );
  return (
    <DetailPanel
      title={B.title}
      step={step}
      count={rows.length}
      actions={<StatusTag>{B.indicative}</StatusTag>}
      flush
    >
      {body}
    </DetailPanel>
  );
}
