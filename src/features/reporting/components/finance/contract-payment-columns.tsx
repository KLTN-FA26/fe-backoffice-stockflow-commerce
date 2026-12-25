import Link from "next/link";
import { CalendarClock, Eye, ShoppingCart } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { formatDate } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { CELL } from "@/components/shared/column-helpers";

import { contractInstallmentsHref, customerDebtHref, paidPercent } from "../../finance-selectors";

import { FullMoney } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { ContractPaymentRow } from "../../types";

const L = FINANCE_REPORT_LABELS.contracts;
const C = L.columns;

/** Thanh tiến độ: phần đã thanh toán trên giá trị hợp đồng. */
function Progress({ row }: { row: ContractPaymentRow }) {
  const percent = paidPercent(row.paid, row.value);
  return (
    <span className="flex min-w-20 items-center gap-2" title={L.progress(percent)}>
      <span className="bg-bg-muted block h-2 flex-1 overflow-hidden rounded-full" aria-hidden>
        <span className="bg-dot-positive block h-full" style={{ width: `${percent}%` }} />
      </span>
      <span className="text-ink-tertiary w-9 text-right text-xs tabular-nums">{percent}%</span>
      <span className="sr-only">{L.progress(percent)}</span>
    </span>
  );
}

/** Cột thanh toán theo hợp đồng; khoá cột sắp xếp được = tên `sort` của BE (signedOn, value, owed, overdue). */
export const CONTRACT_PAYMENT_COLUMNS: ColumnDef<ContractPaymentRow>[] = [
  {
    key: "contract",
    header: C.contract,
    cell: (row) =>
      row.orderId ? (
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.contract(row.orderId)}
          className={`${CELL.code} hover:underline`}
          plainClassName={CELL.ref}
          onClick={(event) => event.stopPropagation()}
        >
          {row.contractNumber}
        </PermittedLink>
      ) : (
        <span className={CELL.ref}>{row.contractNumber}</span>
      ),
  },
  {
    key: "customer",
    header: C.customer,
    className: "min-w-44 whitespace-normal",
    cell: (row) => (
      <Link
        href={customerDebtHref(row.customerId)}
        onClick={(event) => event.stopPropagation()}
        className="text-accent-text font-medium hover:underline"
      >
        {row.customerName ?? C.customer}
      </Link>
    ),
  },
  {
    key: "signedOn",
    header: C.signedOn,
    align: "right",
    sortable: true,
    cell: (row) => <span className={CELL.date}>{formatDate(row.signedOn)}</span>,
  },
  {
    key: "value",
    header: C.value,
    align: "right",
    sortable: true,
    cell: (row) => <FullMoney amount={row.value} />,
  },
  { key: "paid", header: C.paid, align: "right", cell: (row) => <FullMoney amount={row.paid} /> },
  {
    key: "owed",
    header: C.owed,
    align: "right",
    sortable: true,
    cell: (row) => <FullMoney amount={row.owed} />,
  },
  {
    key: "overdue",
    header: C.overdue,
    align: "right",
    sortable: true,
    cell: (row) => (
      <FullMoney amount={row.overdue} className={row.overdue > 0 ? "text-danger" : ""} />
    ),
  },
  { key: "progress", header: C.progress, cell: (row) => <Progress row={row} /> },
  rowActionsColumn<ContractPaymentRow>((row) => {
    const actions: RowAction[] = [
      {
        label: L.viewInstallments,
        icon: Eye,
        href: contractInstallmentsHref(row.contractId),
      },
      {
        label: FINANCE_REPORT_LABELS.customer.pageTitle,
        icon: CalendarClock,
        href: customerDebtHref(row.customerId),
      },
    ];
    if (row.orderId)
      actions.push({
        label: L.openOrder,
        icon: ShoppingCart,
        href: ADMIN_ROUTES.orders.contract(row.orderId),
      });
    return { label: L.rowActions(row.contractNumber), actions };
  }),
];
