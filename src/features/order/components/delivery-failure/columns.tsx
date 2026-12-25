import Link from "next/link";

import { ADMIN_ROUTES, DELIVERY_FAILURE_LABELS } from "@/constants";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";

import {
  DecisionCell,
  DueCell,
  FaultGroupCell,
  FeeCell,
  FirstFailedCell,
  ShipmentCell,
} from "./DeliveryFailureCells";
import {
  DeliveryFailureFlags,
  DeliveryFailureStatus,
  failureReasonLabel,
} from "./DeliveryFailureStatus";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const C = DELIVERY_FAILURE_LABELS.columns;

export const DELIVERY_FAILURE_COLUMNS = [
  "order",
  "status",
  "customer",
  "receipt",
  "reason",
  "openedAt",
  "due",
  "mode",
  "fee",
  "decidedCause",
] as const;
export type DeliveryFailureColumn = (typeof DELIVERY_FAILURE_COLUMNS)[number];
/** Cột mã đơn (link sang chi tiết) luôn hiện. */
export const DELIVERY_FAILURE_LOCKED: readonly DeliveryFailureColumn[] = ["order"];
/** The warehouse and the dispatcher follow a case by its parcel; the customer can be switched on. */
export const DELIVERY_FAILURE_DEFAULT_COLUMNS: readonly DeliveryFailureColumn[] =
  DELIVERY_FAILURE_COLUMNS.filter((column) => column !== "customer");
/**
 * Sales, the sales manager and the accountant follow a case by its order and customer. The parcel's code is off for them,
 * and so is "Nhóm lỗi" (`decidedCause`, P7 GT-1), which belongs to a decision already taken: 1440 px then fits.
 */
export const DELIVERY_FAILURE_OFFICE_COLUMNS: readonly DeliveryFailureColumn[] =
  DELIVERY_FAILURE_COLUMNS.filter((column) => column !== "receipt" && column !== "decidedCause");
export const DELIVERY_FAILURE_COLUMN_LABELS: Record<DeliveryFailureColumn, string> = {
  order: C.order,
  customer: C.customer,
  receipt: C.receipt,
  reason: C.reason,
  openedAt: C.openedAt,
  due: C.due,
  mode: C.mode,
  fee: C.fee,
  decidedCause: C.decidedCause,
  status: C.status,
};

/**
 * Cột danh sách ca (P7, docs 17 §4.15; giữ khoá cột cũ cho cấu hình đã lưu): shipment (ca cũ: phiếu hàng hoàn), lý do tài xế
 * ghi, giao thất bại lần đầu, hạn trả lời, quyết định đang hiệu lực, phí, nhóm lỗi Sale ghi, trạng thái. Mã đơn mở thẳng
 * khối ca của đơn (như cả dòng) — quyết định ở đó.
 */
export function buildDeliveryFailureColumns(
  canOpenOrder: boolean,
): ColumnDef<DeliveryFailureCase>[] {
  return [
    {
      key: "order",
      header: C.order,
      cell: (row) =>
        canOpenOrder ? (
          <Link
            href={ADMIN_ROUTES.orders.deliveryFailureCases(row.orderId)}
            className={`${CELL.code} hover:underline`}
            onClick={(event) => event.stopPropagation()}
          >
            {row.orderNumber}
          </Link>
        ) : (
          <span className={CELL.sku}>{row.orderNumber}</span>
        ),
    },
    {
      key: "status",
      header: C.status,
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <DeliveryFailureStatus failure={row} />
          <DeliveryFailureFlags failure={row} />
        </div>
      ),
      className: "min-w-36",
    },
    {
      key: "customer",
      header: C.customer,
      cell: (row) => (
        <CustomerName
          id={row.customerId}
          name={row.customerName}
          code={row.customerCode}
          className={CELL.name}
        />
      ),
      className: "min-w-36 whitespace-normal",
    },
    {
      key: "receipt",
      header: C.receipt,
      cell: (row) => <ShipmentCell row={row} />,
    },
    {
      key: "reason",
      header: C.reason,
      cell: (row) => (
        <div className="flex max-w-56 min-w-36 flex-col whitespace-normal">
          <span className="text-ink-primary text-[0.8125rem]">
            {failureReasonLabel(row.failureReason)}
          </span>
          {row.failureNote && (
            <span className="text-ink-tertiary line-clamp-2 text-xs" title={row.failureNote}>
              {row.failureNote}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "openedAt",
      header: C.openedAt,
      wrapHeader: true,
      cell: (row) => <FirstFailedCell row={row} />,
      className: "min-w-28 whitespace-normal",
    },
    {
      key: "due",
      header: C.due,
      cell: (row) => <DueCell row={row} />,
      className: "min-w-28 whitespace-normal",
    },
    {
      key: "mode",
      header: C.mode,
      cell: (row) => <DecisionCell row={row} />,
      className: "min-w-32 whitespace-normal",
    },
    {
      key: "fee",
      header: C.fee,
      align: "right",
      cell: (row) => <FeeCell row={row} />,
      className: "min-w-28 whitespace-normal",
    },
    {
      key: "decidedCause",
      header: C.decidedCause,
      cell: (row) => <FaultGroupCell row={row} />,
    },
  ];
}
