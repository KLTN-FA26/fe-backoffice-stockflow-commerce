"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format/date";
import { shortInstallmentName } from "@/lib/format/installment-name";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DataTable } from "@/components/shared/DataTable";
import { PanelLink, QueryPanel } from "@/components/shared/QueryPanel";
import { CELL } from "@/components/shared/column-helpers";

import { useOpenInstallmentsOf } from "../../finance-queries";
import { installmentsHref } from "../../finance-selectors";

import { FullMoney } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FinanceInstallmentRow } from "../../types";

const L = FINANCE_REPORT_LABELS.customer;
const C = L.installmentsColumns;

/** Mã đơn / hợp đồng của đợt: mở đơn khi có quyền xem đơn, không thì là chữ. */
function OrderCode({
  code,
  href,
  className,
  plainClassName,
}: {
  code: string | null | undefined;
  href: string | null | undefined;
  className: string;
  plainClassName: string;
}) {
  if (!code || !href) return <span className={plainClassName}>{code ?? "—"}</span>;
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={href}
      className={`${className} hover:underline`}
      plainClassName={plainClassName}
      onClick={(event) => event.stopPropagation()}
    >
      {code}
    </PermittedLink>
  );
}

const COLUMNS: ColumnDef<FinanceInstallmentRow>[] = [
  {
    key: "installment",
    header: C.installment,
    className: "min-w-44 whitespace-normal",
    cell: (row) => (
      <PermittedLink
        permission={PAYMENT_INSTALLMENT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.installments.detail(row.id)}
        className="text-accent-text font-medium hover:underline"
        plainClassName={CELL.name}
        onClick={(event) => event.stopPropagation()}
      >
        {shortInstallmentName(row.name)}
      </PermittedLink>
    ),
  },
  {
    key: "order",
    header: C.order,
    className: "min-w-44 whitespace-normal",
    cell: (row) => (
      <span className="flex flex-col">
        <OrderCode
          code={row.orderNumber}
          href={row.orderId && ADMIN_ROUTES.orders.payment(row.orderId)}
          className={CELL.code}
          plainClassName={CELL.sku}
        />
        {row.contractNumber && (
          <OrderCode
            code={row.contractNumber}
            href={row.orderId && ADMIN_ROUTES.orders.contract(row.orderId)}
            className="text-accent-text font-mono text-xs"
            plainClassName={`${CELL.sub} font-mono`}
          />
        )}
      </span>
    ),
  },
  {
    key: "outstanding",
    header: C.outstanding,
    align: "right",
    cell: (row) => <FullMoney amount={row.outstanding} />,
  },
  {
    key: "dueDate",
    header: C.dueDate,
    align: "right",
    cell: (row) => (
      <span className={CELL.date}>
        {row.dueDate ? formatDate(row.dueDate) : "—"}
        {(row.daysOverdue ?? 0) > 0 && (
          <span className="text-danger ml-2 text-xs">
            {FINANCE_REPORT_LABELS.installments.daysOverdue(row.daysOverdue ?? 0)}
          </span>
        )}
      </span>
    ),
  },
];

/**
 * Đợt chưa thu của khách theo hạn tăng dần (`set=OPEN&customerId`); bấm dòng → chi tiết đợt. Khách còn nợ nhiều đợt hơn số
 * dòng hiện ở đây thì có đường sang danh sách đủ.
 */
export function CustomerInstallments({
  customerId,
  canReport,
}: {
  customerId: string;
  canReport: boolean;
}) {
  const router = useRouter();
  const canOpen = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.viewPage);
  const query = useOpenInstallmentsOf(customerId);
  const rows = query.data?.items ?? [];
  const total = query.data?.totalElements;
  return (
    <QueryPanel
      title={L.installmentsTitle}
      count={total}
      query={query}
      failed={FINANCE_REPORT_LABELS.loadError}
      empty={rows.length === 0 && L.noInstallments}
      actions={
        canReport &&
        total !== undefined &&
        total > rows.length && (
          <PanelLink href={installmentsHref("OPEN", { customerId })}>
            {L.seeAllInstallments(total)}
          </PanelLink>
        )
      }
    >
      <DataTable
        columns={COLUMNS}
        data={rows}
        rowKey={(row) => row.id}
        label={L.installmentsTitle}
        onRowClick={
          canOpen ? (row) => router.push(PAYMENT_ROUTES.installments.detail(row.id)) : undefined
        }
        pageSize={FINANCE_LIMITS.customerInstallments}
      />
    </QueryPanel>
  );
}
