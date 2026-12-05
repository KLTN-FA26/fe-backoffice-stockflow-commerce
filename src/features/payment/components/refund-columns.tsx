"use client";

import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";

import { CodeLink, MoneyCell, RefundStateDot } from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { OrderRefund } from "../types";

const EMPTY = PAYMENT_LABELS.empty;

const L = PAYMENT_LABELS.refunds;

/** Cột bảng đơn có số tiền phải hoàn (docs 15 §5.3: chờ hoàn / hoàn một phần / đã hoàn). */
export const REFUND_COLUMNS: ColumnDef<OrderRefund>[] = moneyTableColumns(
  [
    {
      key: "order",
      header: PAYMENT_LABELS.columns.order,
      cell: (row) => (
        <CodeLink href={PAYMENT_ROUTES.refunds.ofOrder(row.orderId)}>{row.orderNumber}</CodeLink>
      ),
    },
    {
      key: "status",
      header: PAYMENT_LABELS.columns.status,
      cell: (row) => <RefundStateDot status={row.refundStatus} />,
    },
    {
      key: "refundable",
      header: L.refundable,
      align: "right",
      cell: (row) => <MoneyCell amount={row.refundable} currency={row.currency} />,
    },
    {
      key: "refunded",
      header: L.refunded,
      align: "right",
      cell: (row) => <MoneyCell amount={row.refunded} currency={row.currency} />,
    },
    {
      key: "remaining",
      header: L.remaining,
      align: "right",
      cell: (row) => <MoneyCell amount={row.remaining} currency={row.currency} />,
    },
    // WF-05 BE-51 (F-9): phí khách còn nợ cạnh số còn phải hoàn; BE cũ không gửi → "—"
    {
      key: "feeOwed",
      header: L.orderFeeOwed,
      align: "right",
      cell: (row) =>
        row.feeOwed != null && row.feeOwed > 0 ? (
          <MoneyCell amount={row.feeOwed} currency={row.currency} />
        ) : (
          <span className="text-ink-tertiary">{EMPTY}</span>
        ),
    },
  ],
  { order: "code" },
);
