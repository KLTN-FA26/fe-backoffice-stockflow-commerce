"use client";

import Link from "next/link";

import { CREDIT_REQUEST_LABELS, CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { CELL } from "@/components/shared/column-helpers";

import { isCreditRequestOpen } from "../lifecycle";

import { CreditRequestStatusDot } from "./CreditRequestStatusDot";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CreditRequest } from "../types";

/**
 * The limit the server sends is the customer's limit today: beside a request still open it shows how much more they ask
 * for, beside a decided one it already holds that decision (or a later one) and reads as nonsense ("300 triệu → 200
 * triệu, đã duyệt"). `undefined`: a server older than PR #497 sends no limit at all.
 */
function comparesWithCurrent(row: CreditRequest): boolean {
  return isCreditRequestOpen(row.status) && row.currentCreditLimit !== undefined;
}

/** Có dòng nào so được với hạn mức hiện tại (kể cả null = chưa có) không: có thì cột mới mang tên "hiện tại → xin". */
export function hasCurrentLimit(rows: readonly CreditRequest[] | undefined): boolean {
  return (rows ?? []).some(comparesWithCurrent);
}

/** What was granted, only when it is not what was asked: the status already says "Đã duyệt". */
function grantedText(row: CreditRequest): string | null {
  if (row.status !== "APPROVED" || row.approvedLimit == null) return null;
  const termDays = row.approvedTermDays ?? row.requestedTermDays;
  if (row.approvedLimit === row.requestedLimit && termDays === row.requestedTermDays) return null;
  return CREDIT_REQUEST_LABELS.granted(formatMoney(row.approvedLimit, row.currency), termDays);
}

/** The lines under the amount asked: its term, then what was granted when that differs. */
function RequestedTerms({ row }: { row: CreditRequest }) {
  const granted = grantedText(row);
  return (
    <>
      <span className={CELL.sub}>{row.requestedTermDays} ngày</span>
      {granted && <span className={CELL.sub}>{granted}</span>}
    </>
  );
}

/** "Hạn mức xin" — một số tiền, kỳ hạn bên dưới. */
const REQUESTED_COLUMN: ColumnDef<CreditRequest> = {
  key: "requested",
  header: "Hạn mức xin",
  align: "right",
  cell: (row) => (
    <div className="flex flex-col items-end">
      <span className={CELL.number}>{formatMoney(row.requestedLimit, row.currency)}</span>
      <RequestedTerms row={row} />
    </div>
  ),
};

/**
 * bo-28: "Hạn mức hiện tại → xin" — Kế toán thấy ngay khách xin tăng bao nhiêu. Khách chưa có hạn mức thì vế trái là
 * "Chưa có". Đề nghị đã quyết chỉ còn số xin.
 */
const CURRENT_TO_REQUESTED_COLUMN: ColumnDef<CreditRequest> = {
  key: "requested",
  header: "Hạn mức hiện tại → xin",
  align: "right",
  cell: (row) => (
    <div className="flex flex-col items-end">
      <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        {comparesWithCurrent(row) && (
          <>
            {row.currentCreditLimit != null ? (
              <span className={CELL.ref}>{formatMoney(row.currentCreditLimit, row.currency)}</span>
            ) : (
              <span className={CELL.text}>{CREDIT_REQUEST_LABELS.noCurrentLimit}</span>
            )}
            <span aria-hidden="true" className="text-ink-tertiary">
              →
            </span>
          </>
        )}
        <span className="sr-only">xin</span>
        <span className={CELL.number}>{formatMoney(row.requestedLimit, row.currency)}</span>
      </span>
      <RequestedTerms row={row} />
    </div>
  ),
};

/** 5 cột dữ liệu (không cần ẩn hiện cột); cột khách là link sang chi tiết. `withCurrent`: BE gửi hạn mức hiện tại. */
export function creditRequestColumns(withCurrent: boolean): ColumnDef<CreditRequest>[] {
  return CREDIT_REQUEST_COLUMNS.map((column) =>
    column.key === "requested" && withCurrent ? CURRENT_TO_REQUESTED_COLUMN : column,
  );
}

export const CREDIT_REQUEST_COLUMNS: ColumnDef<CreditRequest>[] = [
  {
    key: "customer",
    header: "Khách hàng",
    cell: (row) => (
      <div className="flex flex-col items-start">
        <Link
          href={CREDIT_REQUEST_ROUTES.detail(row.id)}
          className="text-accent-text text-[0.8125rem] font-medium hover:underline"
        >
          {row.customerName ?? row.customerCode ?? "Khách hàng"}
        </Link>
        <span className="text-ink-tertiary text-xs">
          {row.customerCode && `${row.customerCode} · `}
          {CREDIT_REQUEST_LABELS.source[row.source] ?? row.source}
        </span>
      </div>
    ),
  },
  {
    key: "status",
    header: "Trạng thái",
    cell: (row) => <CreditRequestStatusDot status={row.status} />,
  },
  REQUESTED_COLUMN,
  {
    key: "submittedAt",
    header: "Gửi lúc",
    align: "right",
    cell: (row) => <span className={CELL.date}>{formatDateTime(row.submittedAt)}</span>,
  },
  {
    key: "submittedBy",
    header: "Người gửi",
    cell: (row) => <span>{row.submittedByName ?? "—"}</span>,
  },
];
