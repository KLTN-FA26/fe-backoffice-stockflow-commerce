"use client";

import Link from "next/link";
import { CalendarX2, Combine } from "lucide-react";

import {
  ADMIN_ROUTES,
  CUSTOMER_FALLBACK_LABEL,
  QUOTE_API_STATUSES,
  QUOTE_PRICE_REVIEW_LABELS,
  QUOTE_STATUS_LABELS,
} from "@/constants";
import { QUOTE_MERGE_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";

import { formatMoney } from "@/lib/format";
import { formatDate, formatDateTime } from "@/lib/format/date";

import { isExpired } from "@/features/quote/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import { QUOTE_LIST_LABELS as L, QUOTE_STATUS_TONE_KEY, quoteStatusLabel } from "./copy";
import { QuoteNumberCell, QuoteProjectCell } from "./quote-list-cells";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { QuoteRow } from "@/features/quote/types";

export const STATUS_OPTIONS = QUOTE_API_STATUSES.map((value) => ({
  value,
  label: quoteStatusLabel(value),
}));

export const SORTABLE = new Set(["quoteNumber", "status", "validUntil", "createdAt"]);

export const QUOTE_COLUMNS = [
  "quoteNumber",
  "status",
  "customer",
  "project",
  "total",
  "validUntil",
  "sentAt",
  "order",
  "actions",
] as const;
export type QuoteColumn = (typeof QUOTE_COLUMNS)[number];
export const QUOTE_LOCKED_COLUMNS: readonly QuoteColumn[] = ["quoteNumber", "actions"];
/** "Ngày gửi" is off by default (the column menu turns it on): the list fits 1440 px with the status in view. */
export const QUOTE_DEFAULT_COLUMNS: readonly QuoteColumn[] = QUOTE_COLUMNS.filter(
  (column) => column !== "sentAt",
);
export const QUOTE_COLUMN_LABELS: Record<QuoteColumn, string> = {
  quoteNumber: L.number,
  customer: L.customer,
  project: QUOTE_PROJECT_LABELS.column,
  status: L.status,
  total: L.total,
  validUntil: L.validUntil,
  sentAt: L.sentAt,
  order: L.order,
  actions: "Thao tác",
};

/** Báo giá đã gửi mà quá hạn hiệu lực (job chưa kịp chuyển EXPIRED): khách không còn chấp nhận được. */
export const sentButExpired = (row: Pick<QuoteRow, "status" | "validUntil">) =>
  row.status === "SENT" && isExpired(row.validUntil);

/**
 * Trạng thái, một dòng một trạng thái; báo giá đã gửi mà quá hạn hiệu lực ghi rõ "Hết hiệu lực" bằng chữ (BO-UX-13, WCAG 1.4.1 — không chỉ đổi
 * màu ngày) như trang chi tiết; nháp chờ duyệt giá chỉ ghi "Chờ duyệt giá" (14 BR-10), như đầu trang báo giá; nháp còn yêu cầu gộp của khách chờ ghi
 * rõ (Q7, chủ dự án 04/12: chưa duyệt giá / gửi được cho tới khi Sale trả lời yêu cầu gộp).
 */
function QuoteStatusCell({ row }: { row: QuoteRow }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {row.status === "DRAFT" && row.priceReviewPending ? (
        <StatusDot
          domain="order"
          status={QUOTE_STATUS_TONE_KEY.CHANGES_REQUESTED}
          label={QUOTE_PRICE_REVIEW_LABELS.badge}
        />
      ) : (
        <StatusDot
          domain="order"
          status={QUOTE_STATUS_TONE_KEY[row.status]}
          label={QUOTE_STATUS_LABELS[row.status]}
        />
      )}
      {row.status === "DRAFT" && row.pendingMergeAskCount > 0 && (
        <span className="text-ink-primary inline-flex items-center gap-1 text-xs font-medium">
          <Combine className="text-dot-warning size-3.5" aria-hidden="true" />
          {QUOTE_MERGE_LABELS.pendingBadge(row.pendingMergeAskCount)}
        </span>
      )}
      {sentButExpired(row) && (
        <span className="text-ink-primary inline-flex items-center gap-1 text-xs font-medium">
          <CalendarX2 className="text-dot-danger size-3.5" aria-hidden="true" />
          {L.expired}
        </span>
      )}
    </span>
  );
}

/**
 * Cột danh sách báo giá. "Tổng có thuế" (R5-2 `total`) chỉ có khi BE trả số cho ít nhất một dòng của trang — BE chưa có
 * trường này thì cột không hiện, thay vì một cột toàn "—".
 */
export function buildQuoteColumns(showTotal: boolean): ColumnDef<QuoteRow>[] {
  const columns: ColumnDef<QuoteRow>[] = [
    {
      key: "quoteNumber",
      header: L.number,
      sortable: true,
      cell: (row) => <QuoteNumberCell row={row} />,
    },
    {
      key: "status",
      header: L.status,
      sortable: true,
      cell: (row) => <QuoteStatusCell row={row} />,
    },
    {
      key: "customer",
      header: L.customer,
      // #286: tên / mã khách BE kèm sẵn trong dòng → luôn có `name`, <CustomerName> không gọi `GET /customers/{id}`
      // cho từng dòng (N+1). Thiếu cả hai thì nhãn trung tính, không tra.
      // Two lines at most rather than a wide column: the list fits 1440 px.
      cell: (row) => (
        <span className="line-clamp-2 block max-w-40 whitespace-normal">
          <CustomerName
            id={row.customerId}
            name={row.customerName ?? row.customerCode ?? CUSTOMER_FALLBACK_LABEL}
            code={row.customerCode}
            className={CELL.name}
          />
        </span>
      ),
    },
    {
      key: "project",
      header: QUOTE_PROJECT_LABELS.column,
      cell: (row) => <QuoteProjectCell row={row} />,
    },
    {
      key: "total",
      header: L.total,
      align: "right",
      cell: (row) =>
        row.total != null ? (
          <span className={CELL.number}>{formatMoney(row.total)}</span>
        ) : (
          <span className="text-ink-tertiary text-xs">{L.notPriced}</span>
        ),
    },
    {
      key: "validUntil",
      header: L.validUntil,
      sortable: true,
      align: "right",
      cell: (row) => <span className={CELL.date}>{formatDate(row.validUntil)}</span>,
    },
    {
      key: "sentAt",
      header: L.sentAt,
      align: "right",
      cell: (row) => (
        <span className={CELL.date}>{row.sentAt ? formatDateTime(row.sentAt) : "—"}</span>
      ),
    },
    {
      key: "order",
      header: L.order,
      cell: (row) =>
        row.convertedOrderId ? (
          <Link
            href={ADMIN_ROUTES.orders.detail(row.convertedOrderId)}
            className={
              row.convertedOrderNumber
                ? `${CELL.code} hover:underline`
                : "text-accent-text font-medium hover:underline"
            }
            onClick={(event) => event.stopPropagation()}
          >
            {row.convertedOrderNumber ?? L.openOrder}
          </Link>
        ) : (
          <span className="text-ink-tertiary">—</span>
        ),
    },
  ];
  return showTotal ? columns : columns.filter((column) => column.key !== "total");
}
