import { cn } from "cn";

import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatMoney } from "@/lib/format/money";
import { formatPercent } from "@/lib/format/number";

import { planCoverage } from "../../contract-draft";

const P = ORDER_CONTRACT_LABELS.plan;
const T = CONTRACT_FORM_LABELS.payment;

/** "20%", "33,3%": one decimal at most, and none when it would be 0. */
function percentText(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return formatPercent(rounded / 100, Number.isInteger(rounded) ? 0 : 1);
}

/**
 * The foot of the payment plan, under the amounts it adds up: the installments together and, while they are being written
 * or do not match, the order's total with tax and by how much the two differ (F-04.2). Only a word beforehand: saving and
 * sending are the BE's to refuse.
 */
export function PaymentPlanTotals({
  sum,
  totalWithTax,
  currency,
  labelColumns,
  editing = false,
}: {
  sum: number;
  totalWithTax: number;
  currency: string;
  /** How many columns stand before the amounts. */
  labelColumns: number;
  /** Under the boxes of the form: a column for the remove buttons follows, and the figures move while one types. */
  editing?: boolean;
}) {
  const diff = sum - totalWithTax;
  const coverage = planCoverage(sum, totalWithTax);
  const share = coverage ? percentText(Math.abs(100 - coverage.percent)) : "";
  const rows = [
    { label: P.total, amount: sum, danger: false },
    ...(editing || diff !== 0
      ? [{ label: P.orderTotal, amount: totalWithTax, danger: false }]
      : []),
    ...(diff !== 0
      ? [{ label: (diff < 0 ? T.short : T.over)(share), amount: Math.abs(diff), danger: true }]
      : []),
  ];
  return (
    <tfoot
      aria-live={editing ? "polite" : undefined}
      className="border-t border-(--table-line) [&_tr:first-child>*]:pt-3 [&_tr:last-child>*]:pb-3"
    >
      {rows.map(({ label, amount, danger }) => (
        <tr key={label}>
          <th
            scope="row"
            colSpan={labelColumns}
            className={cn(
              "px-3 py-1 text-right text-[0.8125rem] font-normal",
              danger ? "text-danger" : "text-ink-secondary",
            )}
          >
            {label}
          </th>
          <td
            className={cn(
              "py-1 text-right font-semibold whitespace-nowrap tabular-nums",
              // Ends where the digits above end: the cell's margin, plus the box's own in the form.
              editing ? "pr-5.5" : "pr-4 pl-3",
              danger ? "text-danger" : "text-ink-primary",
            )}
          >
            {formatMoney(amount, currency)}
          </td>
          {editing && <td />}
        </tr>
      ))}
    </tfoot>
  );
}
