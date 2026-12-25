"use client";

import { CalendarX2 } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { formatDate } from "@/lib/format/date";
import { shortInstallmentName } from "@/lib/format/installment-name";

import { HandoverBlockedMark, InstallmentStatus } from "@/components/backoffice/InstallmentStatus";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";

import { FullMoney } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FinanceInstallmentRow } from "../../types";

type Column = ColumnDef<FinanceInstallmentRow>;
const C = PAYMENT_LIST_LABELS.installmentColumns;
const I = PAYMENT_LABELS.installments;

/** A contract or order number: opens the order for who may, otherwise it is only read. */
function DealCode({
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

/** The contract the installment is of, and its order under it. */
const deal: Column = {
  key: "contract",
  header: FINANCE_REPORT_LABELS.installments.deal,
  cell: (row) => (
    <span className="flex flex-col gap-2 whitespace-nowrap">
      <DealCode
        code={row.contractNumber}
        href={row.orderId && ADMIN_ROUTES.orders.contract(row.orderId)}
        className={CELL.code}
        plainClassName={CELL.sku}
      />
      {row.orderNumber && (
        <DealCode
          code={row.orderNumber}
          href={row.orderId && ADMIN_ROUTES.orders.payment(row.orderId)}
          className="text-accent-text font-mono text-xs"
          plainClassName={`${CELL.sub} font-mono`}
        />
      )}
    </span>
  ),
};

const status: Column = {
  key: "status",
  header: C.status,
  cell: (row) => (
    <InstallmentStatus
      status={row.status}
      dueDate={row.dueDate}
      overdueDays={(row.daysOverdue ?? 0) > 0 ? (row.daysOverdue ?? 0) : null}
    />
  ),
};

const installment: Column = {
  key: "installment",
  header: C.installment,
  className: "min-w-44 whitespace-normal",
  cell: (row) => (
    <span className="flex flex-col items-start gap-0.5">
      <PermittedLink
        permission={PAYMENT_INSTALLMENT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.installments.detail(row.id)}
        className="text-accent-text font-medium hover:underline"
        plainClassName={CELL.name}
        onClick={(event) => event.stopPropagation()}
      >
        {shortInstallmentName(row.name)}
      </PermittedLink>
      {row.blocksHandover && <HandoverBlockedMark />}
    </span>
  ),
};

const dueDate: Column = {
  key: "dueDate",
  header: C.dueDate,
  align: "right",
  cell: (row) => {
    if (!row.dueDate)
      return (
        <span className="text-ink-tertiary">
          {row.milestone === "BEFORE_DELIVERY" ? I.beforeDelivery : I.noDueDate}
        </span>
      );
    if ((row.daysOverdue ?? 0) <= 0)
      return <span className={CELL.date}>{formatDate(row.dueDate)}</span>;
    return (
      <span className="text-danger inline-flex items-center gap-1 font-medium tabular-nums">
        <CalendarX2 className="size-3.5" aria-hidden="true" />
        {formatDate(row.dueDate)}
      </span>
    );
  },
};

const outstanding: Column = {
  key: "outstanding",
  header: C.outstanding,
  align: "right",
  cell: (row) => <FullMoney amount={row.outstanding} />,
};

/**
 * The columns an installment has wherever the finance report lists it: the words, the order and the look of "Đợt thanh
 * toán", so that a row found behind a figure reads like the same row there.
 */
export const INSTALLMENT_REPORT_COLUMNS = { deal, status, installment, dueDate, outstanding };
