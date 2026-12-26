import Link from "next/link";

import { ADMIN_ROUTES, REDELIVERY_REFUND_LABELS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = REDELIVERY_REFUND_LABELS;
const C = L.columns;

const COLUMNS: ColumnDef<DeliveryFailureCase>[] = [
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
      row.redeliveryFeeState && row.redeliveryFeeState !== "UNKNOWN" ? (
        <span className={CELL.text}>{L.feeStates[row.redeliveryFeeState]}</span>
      ) : (
        <EmptyCell />
      ),
  },
  {
    key: "customer",
    header: C.customer,
    className: "min-w-40 whitespace-normal",
    cell: (row) => (
      <div className="flex flex-col">
        <CustomerName
          id={row.customerId}
          name={row.customerName}
          code={row.customerCode}
          className={CELL.name}
        />
        {row.customerName && row.customerCode && (
          <span className={CELL.sub}>{row.customerCode}</span>
        )}
      </div>
    ),
  },
  {
    key: "receipt",
    header: C.receipt,
    cell: (row) =>
      row.receiptNumber ? <span className={CELL.sku}>{row.receiptNumber}</span> : <EmptyCell />,
  },
  {
    key: "cancelledAt",
    header: C.cancelledAt,
    cell: (row) =>
      row.redeliveryFeeCancelledAt ? (
        <span className={CELL.date}>{formatDateTime(row.redeliveryFeeCancelledAt)}</span>
      ) : (
        <EmptyCell />
      ),
  },
  {
    key: "feeTotal",
    header: C.feeTotal,
    align: "right",
    cell: (row) =>
      row.redeliveryFeeTotal === null ? (
        <EmptyCell />
      ) : (
        <span className={CELL.number}>{formatMoney(row.redeliveryFeeTotal)}</span>
      ),
  },
  {
    key: "refundOwed",
    header: C.refundOwed,
    align: "right",
    cell: (row) => (
      <span className="text-ink-primary font-mono font-semibold tabular-nums">
        {formatMoney(row.redeliveryFeeRefundOwed)}
      </span>
    ),
  },
];

/**
 * Columns of "Phí giao lại phải hoàn" (§2.L); the amount owed stands last, beside the button of the one act of this list
 * (on the row, as "Nhập phí" on its sister list). `onRecord` null draws no button.
 */
export function redeliveryRefundColumns(
  onRecord: ((row: DeliveryFailureCase) => void) | null,
): ColumnDef<DeliveryFailureCase>[] {
  if (!onRecord) return COLUMNS;
  return [
    ...COLUMNS,
    {
      key: "actions",
      header: C.actions,
      align: "right",
      cell: (row) => (
        <Button type="button" size="sm" variant="outline" onClick={() => onRecord(row)}>
          {PAYMENT_LABELS.recordRefundDialog.submit}
        </Button>
      ),
    },
  ];
}
