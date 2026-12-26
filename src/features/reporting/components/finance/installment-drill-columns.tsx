import { Eye, Landmark, ShoppingCart } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { CELL } from "@/components/shared/column-helpers";

import { customerDebtHref } from "../../finance-selectors";

import { INSTALLMENT_REPORT_COLUMNS as REPORT } from "./installment-cells";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { FinanceInstallmentRow } from "../../types";

const L = FINANCE_REPORT_LABELS.installments;

/** Cột danh sách đợt đứng sau một con số, cùng thứ tự với Đợt thanh toán; khoá cột sắp xếp được = tên `sort` của BE. */
export const INSTALLMENT_DRILL_COLUMNS: ColumnDef<FinanceInstallmentRow>[] = [
  REPORT.deal,
  REPORT.status,
  {
    key: "customer",
    header: PAYMENT_LIST_LABELS.installmentColumns.customer,
    className: "min-w-48 whitespace-normal",
    cell: (row) => (
      <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
    ),
  },
  REPORT.installment,
  { ...REPORT.dueDate, sortable: true },
  { ...REPORT.outstanding, sortable: true },
  rowActionsColumn<FinanceInstallmentRow>((row) => {
    const actions: RowAction[] = [
      { label: L.view, icon: Eye, href: PAYMENT_ROUTES.installments.detail(row.id) },
      {
        label: PAYMENT_LABELS.order.customerDebt,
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
