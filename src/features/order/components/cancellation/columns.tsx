"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, CircleX } from "lucide-react";

import { ADMIN_ROUTES, CANCELLATION_REQUEST_LABELS, ORDER_STATUS_UNKNOWN } from "@/constants";
import { formatMoney } from "@/lib/format";
import { formatClock, formatDate } from "@/lib/format/date";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import { cancellationReasonLabel } from "../../selectors";
import { BACKEND_TO_FE_ORDER_STATUS } from "../../status-map";

import {
  useCancellationApproveDialog,
  useCancellationRejectDialog,
} from "./CancellationDecisionActions";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CancellationRequest } from "../../cancellation-request-schemas";

const L = CANCELLATION_REQUEST_LABELS.columns;
const Q = CANCELLATION_REQUEST_LABELS.queue;
type RequestColumn = ColumnDef<CancellationRequest> & { key: string };
const DASH = <span className="text-ink-tertiary">—</span>;

export const CANCELLATION_QUEUE_COLUMNS = [
  "order",
  "orderStatus",
  "customer",
  "orderTotal",
  "reason",
  "requestedAt",
  "actions",
] as const;
export type CancellationQueueColumn = (typeof CANCELLATION_QUEUE_COLUMNS)[number];
export const CANCELLATION_QUEUE_LOCKED: readonly CancellationQueueColumn[] = ["order", "actions"];
export const CANCELLATION_QUEUE_LABELS: Record<CancellationQueueColumn, string> = {
  order: L.order,
  customer: L.customer,
  orderTotal: L.orderTotal,
  orderStatus: L.orderStatus,
  reason: L.reason,
  requestedAt: L.requestedAt,
  actions: L.actions,
};

/** Trạng thái đơn R5-6 là mã BE (`ON_HOLD`); mã lạ → "Không rõ", không hiện mã thô (BO-UX-6). */
function r5OrderStatus(code: string) {
  return Object.hasOwn(BACKEND_TO_FE_ORDER_STATUS, code)
    ? BACKEND_TO_FE_ORDER_STATUS[code as keyof typeof BACKEND_TO_FE_ORDER_STATUS]
    : ORDER_STATUS_UNKNOWN;
}

/**
 * Sự thật về đơn của một yêu cầu (BO-UX-34) — đọc thẳng từ dòng: BE gửi kèm số đơn, tên khách, tổng / đã thu, trạng thái
 * đơn (R5-6, issue #286), nên không còn gọi `GET /orders/{id}` cho từng dòng (N+1). Thiếu field → null, ô ghi "—" (không
 * đoán). Dòng yêu cầu không mang tiền tệ của đơn: số tiền hiển thị theo VND (tiền tệ của đơn bán).
 */
function requestOrderFacts(row: CancellationRequest) {
  return {
    orderNumber: row.orderNumber,
    customerName: row.customerName,
    total: row.orderTotal,
    // `OrderResponse` không còn `paidAmount` (4B-10, WF-05 BO-08): chỉ số BE kèm trên dòng yêu cầu
    paid: row.paidTotal,
    currency: "VND",
    status: row.orderStatus ? r5OrderStatus(row.orderStatus) : null,
  };
}

type RequestOrderFacts = ReturnType<typeof requestOrderFacts>;

/** Mã đơn của dòng — link tới thẻ yêu cầu huỷ trên chi tiết đơn khi mở được đơn. Chưa biết số đơn → chữ trung tính. */
export function OrderNumberLink({
  row,
  canOpenOrder,
}: {
  row: CancellationRequest;
  canOpenOrder: boolean;
}) {
  const label = row.orderNumber ?? Q.unknownOrder;
  return canOpenOrder ? (
    <Link
      href={ADMIN_ROUTES.orders.cancellationRequest(row.orderId)}
      className={`${CELL.code} hover:underline`}
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </Link>
  ) : (
    <span className={CELL.sku}>{label}</span>
  );
}

/** How far the order is, and whether its run is already printed (nothing when the BE does not say). */
function OrderStateCell({ row }: { row: CancellationRequest }) {
  const { status } = requestOrderFacts(row);
  const printed = row.printingStarted;
  if (!status && printed == null) return DASH;
  return (
    <div className="flex flex-col items-start gap-0.5">
      {status && <StatusDot domain="order" status={status} />}
      {printed != null && (
        <span className={CELL.sub}>{printed ? Q.printingStarted : Q.printingNotStarted}</span>
      )}
    </div>
  );
}

/** Ghi chú của khách: 2 dòng, bấm "Xem thêm" để đọc hết (BO-UX-34 — không còn bị cắt một dòng không cách nào mở). */
function ReasonCell({ row }: { row: CancellationRequest }) {
  const [open, setOpen] = useState(false);
  const noteId = `cancellation-note-${row.requestId}`;
  return (
    <div className="flex max-w-80 min-w-36 flex-col gap-0.5 whitespace-normal">
      <span className="text-ink-primary text-[0.8125rem]">
        {cancellationReasonLabel(row.reasonCode)}
      </span>
      {row.note && (
        <>
          <span
            id={noteId}
            className={`text-ink-secondary text-xs whitespace-pre-line ${open ? "" : "line-clamp-2"}`}
          >
            {row.note}
          </span>
          {row.note.length > Q.noteClampChars && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={noteId}
              onClick={(event) => {
                event.stopPropagation();
                setOpen((value) => !value);
              }}
              className="text-accent-text self-start text-xs hover:underline"
            >
              {open ? Q.noteLess : Q.noteMore}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Menu "⋯" Duyệt / Từ chối của một hàng (backoffice-erp-ui A6): tên truy cập mang số đơn; "Duyệt huỷ" chữ đỏ, cuối menu
 * vì nó huỷ đơn (BO-UX-36). Hộp thoại duyệt nhận số đã thu và giai đoạn in (BO-UX-35) từ cùng nguồn với các cột.
 */
export function RequestRowActions({ row }: { row: CancellationRequest }) {
  const { orderNumber, paid, currency } = requestOrderFacts(row);
  const ids = { orderId: row.orderId, orderNumber, requestId: row.requestId };
  const reject = useCancellationRejectDialog(ids);
  const approve = useCancellationApproveDialog({
    ...ids,
    facts: { paidTotal: paid, printingStarted: row.printingStarted, currency },
  });
  return (
    <RowActionsMenu
      label={`Thao tác với ${orderNumber ?? Q.unknownOrder}`}
      actions={[
        {
          label: CANCELLATION_REQUEST_LABELS.reject.button,
          icon: CircleX,
          disabled: reject.isPending,
          onSelect: reject.show,
        },
        {
          label: CANCELLATION_REQUEST_LABELS.approve.button,
          icon: CircleCheck,
          disabled: approve.isPending,
          danger: true,
          onSelect: approve.show,
        },
      ]}
    >
      {reject.dialog}
      {approve.dialog}
    </RowActionsMenu>
  );
}

/**
 * Cột hàng đợi yêu cầu huỷ — mới nhất trước (BE `requestedAt` DESC). Không còn cột "Trạng thái": hàng đợi chỉ lấy
 * PENDING nên cột đó luôn một giá trị.
 */
export function buildCancellationRequestColumns(
  renderActions: (row: CancellationRequest) => ReactNode,
  canOpenOrder: boolean,
): RequestColumn[] {
  const fact = (render: (facts: RequestOrderFacts) => ReactNode) => (row: CancellationRequest) =>
    render(requestOrderFacts(row));
  return [
    {
      key: "order",
      header: L.order,
      cell: (row) => <OrderNumberLink row={row} canOpenOrder={canOpenOrder} />,
    },
    {
      key: "orderStatus",
      header: L.orderStatus,
      // Whether the run is already printed belongs to how far the order is: it decides what a cancellation costs
      cell: (row) => <OrderStateCell row={row} />,
    },
    {
      key: "customer",
      header: L.customer,
      className: "min-w-36 whitespace-normal",
      cell: fact((f) =>
        f.customerName ? <span className={CELL.name}>{f.customerName}</span> : DASH,
      ),
    },
    {
      key: "orderTotal",
      header: L.orderTotal,
      align: "right",
      cell: fact((f) =>
        f.total == null && f.paid == null ? (
          DASH
        ) : (
          <span className="flex flex-col items-end">
            {f.total != null && (
              <span className={CELL.number}>{formatMoney(f.total, f.currency)}</span>
            )}
            {f.paid != null && (
              <span className={`${CELL.sub} tabular-nums`}>
                {Q.paid(formatMoney(f.paid, f.currency))}
              </span>
            )}
          </span>
        ),
      ),
    },
    { key: "reason", header: L.reason, cell: (row) => <ReasonCell row={row} /> },
    {
      key: "requestedAt",
      header: L.requestedAt,
      cell: (row) => (
        <span className="flex flex-col">
          <span className={CELL.date}>{formatDate(row.requestedAt)}</span>
          <span className={`${CELL.sub} tabular-nums`}>{formatClock(row.requestedAt)}</span>
        </span>
      ),
    },
    {
      key: "actions",
      header: L.actions,
      align: "right",
      sticky: "right",
      className: "w-20",
      cell: renderActions,
    },
  ];
}
