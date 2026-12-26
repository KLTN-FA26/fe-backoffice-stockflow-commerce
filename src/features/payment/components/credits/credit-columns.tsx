"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { CUSTOMER_CREDIT_LABELS } from "@/constants/labels-payment-credit";
import { formatDateTime } from "@/lib/format/date";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { CELL } from "@/components/shared/column-helpers";

import { creditSourceLabel, creditStatusLabel } from "../../credit-selectors";
import { MONO } from "../copy";
import { CodeLink, MoneyCell } from "../primitives";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerCredit } from "../../types";

const L = CUSTOMER_CREDIT_LABELS.columns;

const STATUS_TONE: Record<CustomerCredit["status"], string> = {
  OPEN: "bg-positive",
  USED: "bg-neutral",
  REFUNDED: "bg-special",
  UNKNOWN: "bg-neutral",
};

/** Trạng thái khoản trừ (docs 15 §5.6) — giá trị suy ra của payment, không qua status-map đơn. */
export function CreditStatusDot({ status }: { status: CustomerCredit["status"] }) {
  return (
    <span className="text-ink-primary inline-flex items-center gap-2 text-[0.8125rem] font-medium whitespace-nowrap">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${STATUS_TONE[status]}`} />
      {creditStatusLabel(status)}
    </span>
  );
}

/** Cột bảng khoản trừ của một khách (hồ sơ khách): nguồn, số tiền, đã dùng, đã chuyển hoàn, còn lại, trạng thái. */
export function creditColumns(
  actions: (credit: CustomerCredit) => ReactNode,
): ColumnDef<CustomerCredit>[] {
  return moneyTableColumns(
    [
      {
        key: "code",
        header: L.code,
        cell: (c) => <span className={MONO}>{c.code}</span>,
      },
      { key: "status", header: L.status, cell: (c) => <CreditStatusDot status={c.status} /> },
      {
        key: "sourceOrder",
        header: L.sourceOrder,
        cell: (c) => (
          <CodeLink
            href={ADMIN_ROUTES.orders.payment(c.sourceOrderId)}
            permission={ORDER_PERMISSIONS.viewPage}
          >
            {c.sourceOrderNumber}
          </CodeLink>
        ),
      },
      { key: "source", header: L.source, cell: (c) => creditSourceLabel(c) },
      {
        key: "amount",
        header: L.amount,
        align: "right",
        cell: (c) => <MoneyCell amount={c.amount} currency={c.currency} />,
      },
      {
        key: "used",
        header: L.used,
        align: "right",
        cell: (c) => <MoneyCell amount={c.usedAmount} currency={c.currency} />,
      },
      {
        key: "refunded",
        header: L.refunded,
        align: "right",
        cell: (c) => <MoneyCell amount={c.refundedAmount} currency={c.currency} />,
      },
      {
        key: "remaining",
        header: L.remaining,
        align: "right",
        cell: (c) => <MoneyCell amount={c.remaining} currency={c.currency} />,
      },
      {
        key: "createdAt",
        header: L.createdAt,
        cell: (c) => <span className={CELL.date}>{formatDateTime(c.createdAt)}</span>,
      },
      { key: "actions", header: L.actions, cell: actions },
    ],
    { code: "code", sourceOrder: "code", status: "status", createdAt: "date" },
  );
}
