import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { ADMIN_ROUTES, DELIVERY_FAILURE_LABELS } from "@/constants";

import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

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
const L = DELIVERY_FAILURE_LABELS.list;
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";

export const DELIVERY_FAILURE_COLUMNS = [
  "order",
  "receipt",
  "reason",
  "openedAt",
  "due",
  "mode",
  "fee",
  "decidedCause",
  "status",
  "actions",
] as const;
export type DeliveryFailureColumn = (typeof DELIVERY_FAILURE_COLUMNS)[number];
/** Cột mã đơn (link sang chi tiết) và Thao tác luôn hiện. */
export const DELIVERY_FAILURE_LOCKED: readonly DeliveryFailureColumn[] = ["order", "actions"];
/** Mọi cột hiện mặc định (P7: cột `decidedCause` là "Nhóm lỗi" Sale ghi — GT-1). */
export const DELIVERY_FAILURE_DEFAULT_COLUMNS: readonly DeliveryFailureColumn[] =
  DELIVERY_FAILURE_COLUMNS;
export const DELIVERY_FAILURE_COLUMN_LABELS: Record<DeliveryFailureColumn, string> = {
  order: C.order,
  receipt: C.receipt,
  reason: C.reason,
  openedAt: C.openedAt,
  due: C.due,
  mode: C.mode,
  fee: C.fee,
  decidedCause: C.decidedCause,
  status: C.status,
  actions: "Thao tác",
};

/**
 * Cột danh sách ca (P7, docs 17 §4.15; giữ khoá cột cũ cho cấu hình đã lưu): shipment (ca cũ: phiếu hàng hoàn), lý do tài xế
 * ghi, giao thất bại lần đầu, hạn trả lời, quyết định đang hiệu lực, phí, nhóm lỗi Sale ghi, trạng thái. Danh sách chỉ dẫn
 * sang trang đơn — quyết định ở khối ca của chi tiết đơn.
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
            href={ADMIN_ROUTES.orders.detail(row.orderId)}
            className={`text-accent-text font-medium hover:underline ${MONO}`}
          >
            {row.orderNumber}
          </Link>
        ) : (
          <span className={`text-ink-primary ${MONO}`}>{row.orderNumber}</span>
        ),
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
        <div className="flex max-w-72 flex-col">
          <span className="text-ink-primary text-[0.8125rem]">
            {failureReasonLabel(row.failureReason)}
          </span>
          {row.failureNote && (
            <span className="text-ink-tertiary truncate text-xs">{row.failureNote}</span>
          )}
        </div>
      ),
    },
    {
      key: "openedAt",
      header: C.openedAt,
      cell: (row) => <FirstFailedCell row={row} />,
    },
    { key: "due", header: C.due, cell: (row) => <DueCell row={row} />, className: "min-w-36" },
    {
      key: "mode",
      header: C.mode,
      cell: (row) => <DecisionCell row={row} />,
    },
    {
      key: "fee",
      header: C.fee,
      align: "right",
      cell: (row) => <FeeCell row={row} />,
      className: "min-w-32",
    },
    {
      key: "decidedCause",
      header: C.decidedCause,
      cell: (row) => <FaultGroupCell row={row} />,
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
      className: "min-w-44",
    },
    // Một nút "⋯" (backoffice-erp-ui A6) — quyết định làm ở khối ca của chi tiết đơn
    rowActionsColumn<DeliveryFailureCase>((row) => ({
      label: L.rowActions(row.orderNumber),
      actions: canOpenOrder
        ? [
            {
              label: L.openOrder,
              icon: ExternalLink,
              href: ADMIN_ROUTES.orders.detail(row.orderId),
            },
          ]
        : [],
    })),
  ];
}
