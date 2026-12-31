import { cn } from "cn";

import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatDate, toLocalIsoDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import { DOC_CELL, DocumentTable } from "@/components/shared/DocumentTable";

import { dueRuleText } from "../../sales-contract-rules";
import { installmentDue } from "../../selectors";

import { ContractPart } from "./ContractPart";
import { PaymentPlanTotals } from "./PaymentPlanTotals";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { SalesContract } from "../../sales-contract-schemas";

const S = ORDER_CONTRACT_LABELS.schedule;

const COLUMNS: readonly DocumentTableColumn[] = [
  { key: "seq", label: "#", width: "w-11" },
  { key: "name", label: ORDER_CONTRACT_LABELS.plan.name },
  { key: "due", label: S.due, width: "w-60" },
  { key: "share", label: S.share, width: "w-24", align: "right" },
  { key: "amount", label: S.amount, width: "w-44", align: "right" },
];

/**
 * The payment plan of the contract, one installment a row, closed by its total. When it falls due is the rule agreed on
 * ("Sau ký · 3 ngày": milestone, batch and days in one line), and the real day in front of it once the contract is signed
 * (BO-UX-28). What was collected and what is owed belong to the installments themselves, further down the page.
 */
export function ContractPaymentTable({ contract }: { contract: SalesContract }) {
  const { currency, totalAmount } = contract.totals;
  const today = toLocalIsoDate(new Date().toISOString());
  const plan = contract.paymentPlan;
  // Without a single share the column would be empty from top to bottom.
  const columns = plan.some((entry) => entry.percent != null)
    ? COLUMNS
    : COLUMNS.filter((column) => column.key !== "share");
  return (
    <ContractPart title={S.payment}>
      <DocumentTable
        caption={CONTRACT_FORM_LABELS.payment.caption}
        columns={columns}
        minWidth="min-w-[44rem]"
      >
        <tbody className="divide-y divide-(--table-line)">
          {plan.map((entry) => {
            const due = installmentDue(entry, today);
            return (
              <tr key={entry.seq}>
                <td className={cn(DOC_CELL.td, "text-ink-secondary tabular-nums")}>{entry.seq}</td>
                <td className={cn(DOC_CELL.td, DOC_CELL.name)}>{entry.name}</td>
                <td className={DOC_CELL.td}>
                  {due.dueDate ? (
                    <>
                      <span className="tabular-nums">{formatDate(due.dueDate)}</span>
                      <span className={DOC_CELL.sub}>{dueRuleText(entry)}</span>
                    </>
                  ) : (
                    dueRuleText(entry)
                  )}
                  {due.daysOverdue > 0 && (
                    <span className="text-danger block text-xs font-medium">
                      {S.overdueDays(due.daysOverdue)}
                    </span>
                  )}
                </td>
                {columns.length === COLUMNS.length && (
                  <td className={cn(DOC_CELL.td, DOC_CELL.number)}>
                    {entry.percent != null ? (
                      formatRatePercent(entry.percent)
                    ) : (
                      <span className={DOC_CELL.empty}>—</span>
                    )}
                  </td>
                )}
                <td className={cn(DOC_CELL.td, DOC_CELL.number)}>
                  {formatMoney(entry.amount, currency)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <PaymentPlanTotals
          sum={plan.reduce((sum, entry) => sum + entry.amount, 0)}
          totalWithTax={totalAmount}
          currency={currency}
          labelColumns={columns.length - 1}
        />
      </DocumentTable>
    </ContractPart>
  );
}
