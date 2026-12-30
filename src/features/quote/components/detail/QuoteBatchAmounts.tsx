import { cn } from "cn";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { batchPlanRows } from "@/features/quote/delivery-selectors";

import type { BatchPlanRow } from "@/features/quote/delivery-selectors";
import type { Quote } from "@/features/quote/types";

const B = QUOTE_FORM_LABELS.batchPlan;
const HEAD = "text-ink-secondary py-1.5 pr-4 text-xs font-normal whitespace-nowrap last:pr-0";
const CELL = "py-1.5 pr-4 whitespace-nowrap last:pr-0";

type MoneyKey = "goods" | "surcharge" | "plateFees" | "tax" | "total";
const MONEY_COLUMNS: readonly { key: MoneyKey; label: string; always: boolean }[] = [
  { key: "goods", label: B.goods, always: true },
  { key: "surcharge", label: B.surcharge, always: false },
  { key: "plateFees", label: B.plateFees, always: false },
  { key: "tax", label: B.tax, always: true },
  { key: "total", label: B.total, always: true },
];

/** The money columns worth showing: none before the save has worked the amounts out, and no column of zeros. */
function moneyColumns(rows: readonly BatchPlanRow[]) {
  if (rows.every((row) => row.amounts === null)) return [];
  return MONEY_COLUMNS.filter(
    ({ key, always }) => always || rows.some((row) => row.amounts?.[key]),
  );
}

/**
 * "Theo đợt giao" beside the totals (HOP-DONG-API 2026-12-18 §6.7; owner decision 18/12/2026): the cartons of each batch,
 * fixed by the pricing request, and the indicative amount of each - "dự kiến": the binding payment plan is the contract's.
 * Money is the BE's at the last save; while a line is unpriced only the cartons show. With a single batch it would only say
 * the totals again: nothing renders.
 */
export function QuoteBatchAmounts({
  quote,
  amountsHold = true,
}: {
  quote: Quote;
  /** Off while a draft is edited away from that save: the cartons stay, the money waits for the next save. */
  amountsHold?: boolean;
}) {
  const rows = batchPlanRows(quote).map((row) => (amountsHold ? row : { ...row, amounts: null }));
  if (rows.length < 2) return null;
  const columns = moneyColumns(rows);
  const dated = rows.some((row) => row.deliveryDate);
  return (
    <div className="min-w-0">
      <h3 className="text-ink-primary flex items-baseline gap-2 text-[0.8125rem] font-semibold">
        {B.title}
        <span className="text-ink-secondary font-normal">{B.indicative}</span>
      </h3>
      <div className="mt-1 max-w-2xl overflow-x-auto">
        <table className={cn("w-full text-[0.8125rem]", columns.length === 0 && "max-w-xs")}>
          <caption className="sr-only">{B.caption}</caption>
          <thead>
            <tr className="border-b border-(--table-line)">
              <th scope="col" className={`${HEAD} text-left`}>
                {B.batchHead}
              </th>
              {dated && (
                <th scope="col" className={`${HEAD} text-left`}>
                  {B.deliveryDate}
                </th>
              )}
              <th scope="col" className={`${HEAD} text-right`}>
                {B.cartons}
              </th>
              {columns.map((column) => (
                <th key={column.key} scope="col" className={`${HEAD} text-right`}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-ink-primary divide-y divide-(--table-line) tabular-nums">
            {rows.map((row) => (
              <tr key={row.batchNo}>
                <th scope="row" className={`${CELL} text-left font-normal`}>
                  {B.batch(row.batchNo)}
                </th>
                {dated && (
                  <td className={CELL}>{row.deliveryDate ? formatDate(row.deliveryDate) : ""}</td>
                )}
                <td className={`${CELL} text-right`}>{formatNumber(row.cartons)}</td>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`${CELL} text-right ${column.key === "total" ? "font-medium" : ""}`}
                  >
                    {row.amounts ? formatMoney(row.amounts[column.key], "VND") : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {columns.length === 0 && <p className="text-ink-tertiary mt-1 text-xs">{B.onSave}</p>}
    </div>
  );
}
