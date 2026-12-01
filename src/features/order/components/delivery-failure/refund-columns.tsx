import Link from "next/link";

import { ADMIN_ROUTES, REDELIVERY_REFUND_LABELS } from "@/constants";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = REDELIVERY_REFUND_LABELS;
const C = L.columns;
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const META = "text-ink-tertiary text-xs tabular-nums";
const money = (amount: number | null) => (amount === null ? "—" : formatMoney(amount));

/** Cột màn "Phí giao lại phải hoàn tay" (§2.L): số phải hoàn in đậm. */
export const REDELIVERY_REFUND_COLUMNS: ColumnDef<DeliveryFailureCase>[] = [
  {
    key: "order",
    header: C.order,
    cell: (row) => (
      <Link
        href={ADMIN_ROUTES.orders.detail(row.orderId)}
        className={`text-accent-text font-medium hover:underline ${MONO}`}
      >
        {row.orderNumber}
      </Link>
    ),
  },
  {
    key: "customer",
    header: C.customer,
    cell: (row) => (
      <div className="flex min-w-40 flex-col">
        <span className="text-ink-primary text-[0.8125rem]">{row.customerName ?? "—"}</span>
        {row.customerCode && <span className={`${META} ${MONO}`}>{row.customerCode}</span>}
      </div>
    ),
  },
  {
    key: "receipt",
    header: C.receipt,
    cell: (row) => <span className={`text-ink-primary ${MONO}`}>{row.receiptNumber ?? "—"}</span>,
  },
  {
    key: "feeTotal",
    header: C.feeTotal,
    align: "right",
    cell: (row) => <span className="font-mono tabular-nums">{money(row.redeliveryFeeTotal)}</span>,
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
      <span className={META}>
        {row.redeliveryFeeCancelledAt ? formatDateTime(row.redeliveryFeeCancelledAt) : "—"}
      </span>
    ),
  },
];
