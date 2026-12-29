"use client";

import Link from "next/link";
import { cn } from "cn";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { daysBetween, todayIso } from "@/lib/date-range";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import { installmentTakesMoney } from "../lifecycle";
import { daysOverdue, handoverGrantedUnpaid } from "../selectors";
import { CodeLink, HandoverGateBadge, InstallmentLabel, MoneyCell } from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CollectRow } from "../collect";
import type { Installment } from "../types";

const LI = PAYMENT_LABELS.installments;
const L = LI.collect;
const LINK = "text-accent-text hover:underline";

/** The day in the words one would use on the phone, the date under it. */
function DueCell({ row }: { row: Installment }) {
  if (!row.dueDate)
    return (
      <span className="flex flex-col items-start gap-0.5">
        <span className="text-ink-primary text-[0.8125rem] font-medium">
          {row.deliveryBatchSeq != null ? LI.beforeBatch(row.deliveryBatchSeq) : LI.beforeDelivery}
        </span>
        {handoverGrantedUnpaid(row) && <HandoverGateBadge installment={row} />}
      </span>
    );
  const left = daysBetween(todayIso(), row.dueDate.slice(0, 10));
  return (
    <span className="flex flex-col">
      <span
        className={cn(
          "text-[0.8125rem] font-medium",
          row.overdue ? "text-danger" : "text-ink-primary",
        )}
      >
        {row.overdue
          ? PAYMENT_LIST_LABELS.overdueDays(daysOverdue(row))
          : left <= 0
            ? L.dueToday
            : L.dueIn(left)}
      </span>
      <span className={`${CELL.sub} tabular-nums`}>{L.dueOn(formatDate(row.dueDate))}</span>
    </span>
  );
}

function CustomerCell({
  row: { installment, span, total },
  canOpenDebt,
  canOpenChat,
}: {
  row: CollectRow;
  canOpenDebt: boolean;
  canOpenChat: boolean;
}) {
  const { customerId, customerName, customerCode, currency } = installment;
  const stop = (event: React.MouseEvent) => event.stopPropagation();
  return (
    // Stays under the header while a long customer scrolls by: every line on screen keeps its name
    <span className="sticky top-12 flex flex-col items-start gap-0.5">
      {canOpenDebt && customerName ? (
        <Link
          href={PAYMENT_ROUTES.receivablesOf(customerId)}
          className={cn(CELL.name, LINK)}
          onClick={stop}
        >
          {customerName}
        </Link>
      ) : (
        <CustomerName
          id={customerId}
          name={customerName}
          code={customerCode}
          className={CELL.name}
        />
      )}
      {/* One line needs no sum: it is the amount beside it */}
      {span > 1 && (
        <span className="text-ink-secondary text-xs tabular-nums">
          {L.ofCustomer(span, formatMoney(total, currency))}
        </span>
      )}
      {canOpenChat && (
        <Link
          href={ADMIN_ROUTES.chat.ofCustomer(customerId)}
          className={cn("text-xs", LINK)}
          onClick={stop}
        >
          {LI.openChat}
        </Link>
      )}
    </span>
  );
}

export function buildCollectColumns({
  canOpenDebt,
  canOpenChat,
  onRecord,
}: {
  canOpenDebt: boolean;
  canOpenChat: boolean;
  /** Left out for whoever may not record money: the column would only be empty. */
  onRecord?: (row: Installment) => void;
}): ColumnDef<CollectRow>[] {
  const columns: ColumnDef<CollectRow>[] = [
    {
      key: "customer",
      header: L.columns.customer,
      className: "min-w-40 border-r border-(--table-line) align-top whitespace-normal sm:min-w-52",
      rowSpan: (row) => row.span,
      cell: (row) => <CustomerCell row={row} canOpenDebt={canOpenDebt} canOpenChat={canOpenChat} />,
    },
    {
      key: "installment",
      header: L.columns.installment,
      className: "min-w-52 whitespace-normal",
      cell: ({ installment }) => (
        // Two links in one cell: the gap keeps them apart under a finger
        <span className="flex flex-col items-start gap-1.5">
          <Link
            href={PAYMENT_ROUTES.installments.detail(installment.installmentId)}
            className={cn("text-[0.8125rem] font-medium", LINK)}
            onClick={(event) => event.stopPropagation()}
          >
            <InstallmentLabel installment={installment} />
          </Link>
          <CodeLink
            href={ADMIN_ROUTES.orders.contract(installment.orderId)}
            permission={ORDER_PERMISSIONS.viewPage}
          >
            {installment.contractNumber}
          </CodeLink>
        </span>
      ),
    },
    {
      key: "due",
      header: L.columns.due,
      className: "min-w-36",
      cell: ({ installment }) => <DueCell row={installment} />,
    },
    {
      key: "outstanding",
      header: L.columns.outstanding,
      align: "right",
      className: "min-w-32",
      cell: ({ installment: i }) => (
        <span className="flex flex-col items-end">
          <MoneyCell amount={i.outstanding} currency={i.currency} />
          {i.paidAmount > 0 && (
            <span className={`${CELL.sub} tabular-nums`}>
              {L.paidPart(formatMoney(i.paidAmount, i.currency))}
            </span>
          )}
        </span>
      ),
    },
  ];
  if (onRecord)
    columns.push({
      key: "actions",
      header: L.columns.actions,
      className: "w-px",
      cell: ({ installment }) =>
        installmentTakesMoney(installment.status) && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={L.recordOf(installment.contractNumber, installment.seq)}
            onClick={(event) => {
              event.stopPropagation();
              onRecord(installment);
            }}
          >
            {PAYMENT_LABELS.receipts.createAction}
          </Button>
        ),
    });
  return columns;
}
