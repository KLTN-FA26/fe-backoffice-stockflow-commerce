"use client";

import { Eye, ShoppingCart } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { EINVOICE_ROUTES } from "@/constants/einvoice";
import {
  RETURN_CHANNEL_LABELS,
  RETURN_LABELS,
  RETURN_REASON_LABELS,
} from "@/constants/labels-return";
import { RETURN_ROUTES } from "@/constants/returns";

import { formatClock } from "@/lib/format/date";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { CodeLink, Money, ReturnStatusDot, TextLink, When } from "./primitives";
import { ReturnDraftReceiptMarker } from "./ReturnDraftReceiptMarker";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReturnRow } from "../types";

const C = RETURN_LABELS.columns;

/** Cột bật / tắt được ở công cụ "Ẩn hiện cột". Cột Hoá đơn của tab Kế toán luôn hiện (không nằm trong danh sách). */
export const RETURN_LIST_COLUMNS = [
  "rma",
  "status",
  "order",
  "customer",
  "reason",
  "channel",
  "requestedAt",
  "deadline",
  "settlement",
] as const;
export type ReturnListColumn = (typeof RETURN_LIST_COLUMNS)[number];
/** Số RMA là link sang chi tiết — luôn hiện. */
export const RETURN_LIST_LOCKED: readonly ReturnListColumn[] = ["rma"];
/** Where a request came from is told on its page and rarely asked of the queue: off until switched on, so 1440 px fits. */
export const RETURN_LIST_DEFAULTS: readonly ReturnListColumn[] = RETURN_LIST_COLUMNS.filter(
  (column) => column !== "channel",
);
export const RETURN_LIST_COLUMN_LABELS: Record<ReturnListColumn, string> = {
  rma: C.rma,
  order: C.order,
  customer: C.customer,
  reason: C.reason,
  channel: C.channel,
  requestedAt: C.requestedAt,
  deadline: C.deadline,
  settlement: C.settlement,
  status: C.status,
};

/** Statuses in which a refund has been worked out. Before that the server sends 0, which would read as "no refund". */
const REFUND_KNOWN: ReadonlySet<ReturnRow["status"]> = new Set(["SETTLEMENT_PENDING", "RESOLVED"]);

/** Hàng đợi yêu cầu trả hàng (docs 17 §4.10): số RMA, đơn, khách, lý do, nguồn, hạn gửi hàng, giá trị hoàn, trạng thái. */
export const RETURN_COLUMNS: ColumnDef<ReturnRow>[] = [
  {
    key: "rma",
    header: C.rma,
    cell: (row) => <CodeLink href={RETURN_ROUTES.detail(row.id)}>{row.rmaNumber}</CodeLink>,
  },
  {
    key: "status",
    header: C.status,
    // WF-05 BE-23: đang có phiếu nháp đếm hàng → nêu ngay trên dòng, kèm đường tới phiếu đó
    cell: (row) =>
      row.receiptDraftOpen ? (
        <span className="flex flex-col items-start gap-0.5">
          <ReturnStatusDot status={row.status} />
          <ReturnDraftReceiptMarker returnRequestId={row.id} />
        </span>
      ) : (
        <ReturnStatusDot status={row.status} />
      ),
  },
  {
    key: "order",
    header: C.order,
    cell: (row) => (
      <CodeLink href={ADMIN_ROUTES.orders.detail(row.orderId)}>{row.orderNumber}</CodeLink>
    ),
  },
  {
    key: "customer",
    header: C.customer,
    className: "min-w-40 whitespace-normal",
    cell: (row) => (
      <CustomerName
        id={row.customerId}
        name={row.customerName}
        code={row.customerCode}
        className={CELL.name}
      />
    ),
  },
  // Customer, reason and source wrap (the cell default is one line) and the time sits under the date: with real values the
  // queue fits 1160px at 1440 (dense)
  {
    key: "reason",
    header: C.reason,
    className: "min-w-28 whitespace-normal",
    cell: (row) => RETURN_REASON_LABELS[row.reasonCode],
  },
  {
    key: "channel",
    header: C.channel,
    className: "min-w-28 whitespace-normal",
    cell: (row) => RETURN_CHANNEL_LABELS[row.channel],
  },
  {
    key: "requestedAt",
    header: C.requestedAt,
    cell: (row) => (
      <span className="flex flex-col">
        <When iso={row.requestedAt} withTime={false} />
        <span className="text-ink-tertiary text-xs tabular-nums">
          {formatClock(row.requestedAt)}
        </span>
      </span>
    ),
  },
  {
    key: "deadline",
    header: C.deadline,
    wrapHeader: true,
    cell: (row) =>
      row.status === "AWAITING_RETURN" ? <When iso={row.returnDeadline} withTime={false} /> : null,
  },
  {
    key: "settlement",
    header: C.settlement,
    align: "right",
    wrapHeader: true,
    cell: (row) =>
      REFUND_KNOWN.has(row.status) ? (
        <Money amount={row.settlementAmount} currency={row.currency} />
      ) : (
        <EmptyCell />
      ),
  },
];

/** Cột "Thao tác" (backoffice-erp-ui A6): một nút "⋯", luôn hiện, không nằm trong "Ẩn hiện cột". */
export const RETURN_ACTIONS_COLUMN = rowActionsColumn<ReturnRow>((row) => ({
  label: RETURN_LABELS.rowActions.menu(row.rmaNumber),
  actions: [
    { label: RETURN_LABELS.rowActions.viewDetail, icon: Eye, href: RETURN_ROUTES.detail(row.id) },
    {
      label: RETURN_LABELS.rowActions.viewOrder,
      icon: ShoppingCart,
      href: ADMIN_ROUTES.orders.detail(row.orderId),
    },
  ],
}));

/** Tab "Cần hoá đơn điều chỉnh" (Kế toán): thêm link sang hoá đơn điện tử của đơn (docs 21 §4.4). */
export const VAT_ADJUSTMENT_COLUMNS: ColumnDef<ReturnRow>[] = [
  ...RETURN_COLUMNS.filter((column) => column.key !== "deadline"),
  {
    key: "invoice",
    header: C.invoice,
    cell: (row) => (
      <TextLink href={EINVOICE_ROUTES.ofOrder(row.orderId)}>{RETURN_LABELS.openInvoices}</TextLink>
    ),
  },
];
