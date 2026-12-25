"use client";

import Link from "next/link";
import { Clock, MessageSquareWarning } from "lucide-react";

import {
  DESIGN_QUOTE_REQUEST_LABELS as COPY,
  DESIGN_STATUS_LABELS,
  DESIGN_STATUS_TONE_KEY,
} from "@/constants";

import { formatDate, formatDateTime } from "@/lib/format/date";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { SalesOwnerLine } from "@/components/backoffice/SalesOwnerNotes";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { waitingOf } from "../selectors";
import { QuoteRequestActions } from "./QuoteRequestActions";
import { RequestAddressLine } from "./request-address";
import { RequestStatus } from "./RequestStatus";

import type { DesignStatus } from "@/constants";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CloseRequestMutation } from "./CloseRequestDialog";
import type { WaitLevel } from "../selectors";
import type { ProjectQuoteRequest } from "../types";

const DASH = <span className="text-ink-tertiary">—</span>;
const C = COPY.columns;

export const PROJECT_REQUEST_COLUMNS = [
  "project",
  "status",
  "customer",
  "designs",
  "cartons",
  "delivery",
  "requestedAt",
  "actions",
] as const;
export type ProjectRequestColumn = (typeof PROJECT_REQUEST_COLUMNS)[number];
export const PROJECT_REQUEST_LOCKED_COLUMNS: readonly ProjectRequestColumn[] = [
  "project",
  "actions",
];
/**
 * "Tổng số thùng" and "Giao mong muốn" are off by default (the column menu turns them on; the request shows both): the
 * list fits 1440 px with the approval progress, the status and its action in view.
 */
export const PROJECT_REQUEST_DEFAULT_COLUMNS: readonly ProjectRequestColumn[] =
  PROJECT_REQUEST_COLUMNS.filter((column) => column !== "cartons" && column !== "delivery");
export const PROJECT_REQUEST_COLUMN_LABELS: Record<ProjectRequestColumn, string> = {
  project: C.project,
  customer: C.customer,
  designs: C.designs,
  cartons: C.totalCartons,
  delivery: C.delivery,
  requestedAt: C.requestedAt,
  status: C.status,
  actions: C.actions,
};

export function DesignStatusDot({ status }: { status: DesignStatus }) {
  return (
    <StatusDot
      domain="order"
      status={DESIGN_STATUS_TONE_KEY[status]}
      label={DESIGN_STATUS_LABELS[status]}
    />
  );
}

/** Lý do trả lại của thiết kế: icon có tooltip trên ô trạng thái (cột riêng ẩn mặc định — thường trống). */
export function ReturnReasonIcon({ reason, name }: { reason: string; name: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`${COPY.returnReason} — ${name}: ${reason}`}
            className="hover:text-ink-primary rounded-[var(--r-sm)] p-0.5"
          >
            <MessageSquareWarning className="text-dot-warning size-3.5" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-72">{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Tên khách dài cắt bằng "…" (đủ tên ở tooltip của ô) để bảng vừa màn 1440px (bo-01).
const customerCell = (row: ProjectQuoteRequest) => (
  <span className="block max-w-[11rem] truncate" title={row.customerName ?? undefined}>
    <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
    {/* KE-HOACH sales-owner §10.2: hộp yêu cầu báo giá hiện ai phụ trách khách. */}
    <SalesOwnerLine customerId={row.customerId} />
  </span>
);

const deliveryCell = (row: ProjectQuoteRequest) =>
  row.desiredDeliveryDate ? (
    <span className={CELL.date}>{formatDate(row.desiredDeliveryDate)}</span>
  ) : (
    DASH
  );

const WAIT_CLASS: Record<WaitLevel, string> = {
  normal: "text-ink-tertiary",
  warn: "text-warning-ink font-medium",
  long: "text-danger font-medium",
};

/** Giờ gửi + "Đã chờ …" của yêu cầu đang mở (bo-01): chờ lâu tô cam / đỏ, kèm icon và chữ (không chỉ màu). */
const requestedAtCell = (row: ProjectQuoteRequest, now: Date) => {
  const waiting = waitingOf(row, now);
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className={CELL.date}>{formatDateTime(row.requestedAt)}</span>
      {waiting && (
        <span className={`inline-flex items-center gap-1 text-xs ${WAIT_CLASS[waiting.level]}`}>
          <Clock className="size-3" aria-hidden="true" />
          {waiting.label}
        </span>
      )}
    </span>
  );
};

/** So sánh cho sắp xếp ở FE — chỉ sắp các dòng của trang đang xem (BE không nhận tham số sort). */
const byText =
  <T,>(get: (row: T) => string | null | undefined) =>
  (a: T, b: T) =>
    (get(a) ?? "").localeCompare(get(b) ?? "", "vi");
const byNumber =
  <T,>(get: (row: T) => number) =>
  (a: T, b: T) =>
    get(a) - get(b);
const SORT_CUSTOMER = byText<ProjectQuoteRequest>((row) => row.customerName);
const SORT_DELIVERY = byText<ProjectQuoteRequest>((row) => row.desiredDeliveryDate);
const SORT_REQUESTED = byText<ProjectQuoteRequest>((row) => row.requestedAt);
const SORT_STATUS = byText<ProjectQuoteRequest>((row) => row.status);
export const totalCartons = (row: ProjectQuoteRequest) =>
  row.lines.reduce((sum, line) => sum + line.cartons, 0);

/** Cột thao tác ghim phải: nút chính luôn thấy được dù bảng cuộn ngang (BO-UX-10). */
const actionsColumn = (
  close: CloseRequestMutation,
  viewHref: (row: ProjectQuoteRequest) => string,
): ColumnDef<ProjectQuoteRequest> => ({
  key: "actions",
  header: C.actions,
  align: "right",
  sticky: "right",
  cell: (row) => <QuoteRequestActions row={row} close={close} viewHref={viewHref(row)} />,
});

/** "Đã duyệt x/y": BE trả `approvedCount` / `lineCount` (BE #451); BE cũ thì đếm từ dòng. */
export function approvedProgress(row: ProjectQuoteRequest): { approved: number; total: number } {
  return {
    approved:
      row.approvedCount ?? row.lines.filter((line) => line.designStatus === "APPROVED").length,
    total: row.lineCount ?? row.lines.length,
  };
}

/** Cột của hộp yêu cầu báo giá dự án (xem `PROJECT_REQUEST_COLUMNS`). */
export function projectQuoteRequestColumns(
  close: CloseRequestMutation,
  viewHref: (row: ProjectQuoteRequest) => string,
  now: Date,
): ColumnDef<ProjectQuoteRequest>[] {
  return [
    {
      key: "project",
      header: C.project,
      sortable: true,
      compare: byText((row) => row.projectName),
      // Tên dự án dẫn tới trang chi tiết yêu cầu (bo-04).
      // Flow audit 2026-12-03 §3: địa chỉ giao dưới tên — hai yêu cầu cùng dự án khác nhau ở địa chỉ.
      cell: (row) => (
        <span className="block">
          <Link
            href={viewHref(row)}
            title={row.projectName}
            className="text-accent-text block max-w-[14rem] truncate font-medium hover:underline"
          >
            {row.projectName}
          </Link>
          <RequestAddressLine row={row} />
        </span>
      ),
    },
    {
      key: "status",
      header: C.status,
      sortable: true,
      compare: SORT_STATUS,
      // Wraps (the merge line names a quote number): the column never grows past its status.
      className: "whitespace-normal",
      cell: (row) => <RequestStatus row={row} />,
    },
    {
      key: "customer",
      header: C.customer,
      sortable: true,
      compare: SORT_CUSTOMER,
      cell: customerCell,
    },
    {
      key: "designs",
      header: C.designs,
      align: "right",
      sortable: true,
      compare: byNumber((row) => approvedProgress(row).total),
      cell: (row) => {
        const { approved, total } = approvedProgress(row);
        return (
          <span className="inline-flex flex-col items-end">
            <span className={CELL.number}>{total}</span>
            <span
              className={`text-xs tabular-nums ${approved === total ? "text-positive-ink" : "text-ink-tertiary"}`}
            >
              {COPY.approvedOf(approved, total)}
            </span>
          </span>
        );
      },
    },
    {
      key: "cartons",
      header: C.totalCartons,
      align: "right",
      sortable: true,
      compare: byNumber(totalCartons),
      cell: (row) => <span className={CELL.number}>{totalCartons(row)}</span>,
    },
    {
      key: "delivery",
      header: C.delivery,
      align: "right",
      sortable: true,
      compare: SORT_DELIVERY,
      cell: deliveryCell,
    },
    {
      key: "requestedAt",
      header: C.requestedAt,
      align: "right",
      sortable: true,
      compare: SORT_REQUESTED,
      cell: (row) => requestedAtCell(row, now),
    },
    actionsColumn(close, viewHref),
  ];
}
