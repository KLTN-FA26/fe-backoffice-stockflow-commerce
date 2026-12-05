import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { ADMIN_ROUTES, DELIVERY_FAILURE_LABELS, REDELIVERY_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { DueCell, FeeCell } from "./DeliveryFailureCells";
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
const META = "text-ink-tertiary text-xs tabular-nums";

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
/** Mặc định ẩn "Nguyên nhân Sale ghi" (mở khi cần đối chiếu với lý do bên vận chuyển báo). */
export const DELIVERY_FAILURE_DEFAULT_COLUMNS: readonly DeliveryFailureColumn[] =
  DELIVERY_FAILURE_COLUMNS.filter((column) => column !== "decidedCause");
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
 * Cột danh sách ca (§2.A) — danh sách chỉ dẫn sang trang đơn, không quyết ngay trên dòng. Lý do bên vận chuyển báo (`failureReason`)
 * khác nguyên nhân Sale ghi (`decidedCause`) — hai cột riêng.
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
      cell: (row) => <span className={`text-ink-primary ${MONO}`}>{row.receiptNumber ?? "—"}</span>,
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
      cell: (row) => <span className={META}>{formatDateTime(row.openedAt)}</span>,
    },
    { key: "due", header: C.due, cell: (row) => <DueCell row={row} />, className: "min-w-36" },
    {
      key: "mode",
      header: C.mode,
      cell: (row) =>
        row.redeliveryMode === null ? (
          <span className={META}>—</span>
        ) : (
          <span className="text-ink-primary text-[0.8125rem]">
            {row.redeliveryMode === "OWN_TRIP"
              ? REDELIVERY_LABELS.modeOnCase.OWN_TRIP
              : REDELIVERY_LABELS.modeOnCase.WITH_NEXT_BATCH(row.travelsWithBatchSeq)}
          </span>
        ),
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
      cell: (row) =>
        row.decidedCause ? (
          <span className="text-ink-primary text-[0.8125rem]">
            {failureReasonLabel(row.decidedCause)}
          </span>
        ) : (
          <span className={META}>—</span>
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
