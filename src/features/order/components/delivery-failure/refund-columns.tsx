import Link from "next/link";

import { ADMIN_ROUTES, REDELIVERY_REFUND_LABELS } from "@/constants";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = REDELIVERY_REFUND_LABELS;
const C = L.columns;
const money = (amount: number | null) => (amount === null ? "—" : formatMoney(amount));

/** Cột màn "Phí giao lại phải hoàn tay" (§2.L): số phải hoàn in đậm. */
export const REDELIVERY_REFUND_COLUMNS: ColumnDef<DeliveryFailureCase>[] = [
  {
    key: "order",
    header: C.order,
    cell: (row) => (
      <Link
        href={ADMIN_ROUTES.orders.payment(row.orderId)}
        className={`${CELL.code} hover:underline`}
      >
        {row.orderNumber}
      </Link>
    ),
  },
  {
    key: "feeState",
    header: C.feeState,
    cell: (row) =>
      row.redeliveryFeeState && row.redeliveryFeeState !== "UNKNOWN"
        ? L.feeStates[row.redeliveryFeeState]
        : "—",
  },
  {
    key: "customer",
    header: C.customer,
    cell: (row) => (
      <div className="flex min-w-40 flex-col">
        <span className={CELL.name}>{row.customerName ?? "—"}</span>
        {row.customerCode && <span className={CELL.sub}>{row.customerCode}</span>}
      </div>
    ),
  },
  {
    key: "receipt",
    header: C.receipt,
    cell: (row) => <span className={CELL.sku}>{row.receiptNumber ?? "—"}</span>,
  },
  {
    key: "feeTotal",
    header: C.feeTotal,
    align: "right",
    cell: (row) => <span className={CELL.number}>{money(row.redeliveryFeeTotal)}</span>,
  },
  {
    key: "refundOwed",
    header: C.refundOwed,
    align: "right",
    cell: (row) => (
      <span className="text-ink-primary font-mono font-semibold tabular-nums">
        {money(row.redeliveryFeeRefundOwed)}
      </span>
    ),
  },
  {
    key: "cancelledAt",
    header: C.cancelledAt,
    cell: (row) => (
      <span className={CELL.date}>
        {row.redeliveryFeeCancelledAt ? formatDateTime(row.redeliveryFeeCancelledAt) : "—"}
      </span>
    ),
  },
];
