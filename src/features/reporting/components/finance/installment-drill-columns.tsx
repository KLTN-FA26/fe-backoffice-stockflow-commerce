import Link from "next/link";
import { Eye, Landmark, ShoppingCart } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { formatDate } from "@/lib/format/date";
import { shortInstallmentName } from "@/lib/format/installment-name";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { CELL } from "@/components/shared/column-helpers";
import { Badge } from "@/components/ui/badge";

import { customerDebtHref } from "../../finance-selectors";

import { FullMoney } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { FinanceInstallmentRow } from "../../types";

const L = FINANCE_REPORT_LABELS.installments;
const C = L.columns;

/** Hạn trả + chip "Trễ N ngày" / "Chặn bàn giao" — tín hiệu nằm ở chip, không tô cả dòng. */
function StatusChips({ row }: { row: FinanceInstallmentRow }) {
  const late = (row.daysOverdue ?? 0) > 0;
  if (!late && !row.blocksHandover) return <span className="text-ink-tertiary">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {late && (
        <Badge variant="outline" className="border-danger/30 bg-danger/10 text-danger">
          {L.daysOverdue(row.daysOverdue ?? 0)}
        </Badge>
      )}
      {row.blocksHandover && (
        <Badge variant="outline" className="border-warning/30 bg-warning/10 text-warning-ink">
          {L.blocksHandover}
        </Badge>
      )}
    </span>
  );
}

/** Cột danh sách đợt đứng sau một con số; khoá cột sắp xếp được = tên `sort` của BE. */
export const INSTALLMENT_DRILL_COLUMNS: ColumnDef<FinanceInstallmentRow>[] = [
  {
    key: "customer",
    header: C.customer,
    className: "min-w-48 whitespace-normal",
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
    key: "installment",
    header: C.installment,
    className: "min-w-56 whitespace-normal",
    cell: (row) => (
      <span className="flex flex-col">
        <span className={CELL.sku}>{row.orderNumber ?? row.contractNumber ?? "—"}</span>
        <span className={CELL.sub}>{shortInstallmentName(row.name)}</span>
      </span>
    ),
  },
  { key: "status", header: C.status, cell: (row) => <StatusChips row={row} /> },
  {
    key: "outstanding",
    header: C.outstanding,
    align: "right",
    sortable: true,
    cell: (row) => <FullMoney amount={row.outstanding} />,
  },
  {
    key: "dueDate",
    header: C.dueDate,
    align: "right",
    sortable: true,
    cell: (row) => <span className={CELL.date}>{row.dueDate ? formatDate(row.dueDate) : "—"}</span>,
  },
  rowActionsColumn<FinanceInstallmentRow>((row) => {
    const actions: RowAction[] = [
      { label: L.view, icon: Eye, href: PAYMENT_ROUTES.installments.detail(row.id) },
      {
        label: FINANCE_REPORT_LABELS.customer.pageTitle,
        icon: Landmark,
        href: customerDebtHref(row.customerId),
      },
    ];
    if (row.orderId)
      actions.push({
        label: FINANCE_REPORT_LABELS.contracts.openOrder,
        icon: ShoppingCart,
        href: ADMIN_ROUTES.orders.contract(row.orderId),
      });
    return { label: L.rowActions(row.orderNumber ?? row.name), actions };
  }),
];
