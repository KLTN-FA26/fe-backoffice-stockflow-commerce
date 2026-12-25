"use client";

import Link from "next/link";

import { BANK_TRANSACTION_LABELS, BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";

import { reviewReasonText } from "../selectors";

import { BankTransactionStatusDot, MONO } from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { BankTransaction } from "../types";

/** Tên cột trạng thái — cũng là nhãn chip khi lọc theo `?status=` (link "Việc của bạn"). */
export const BANK_TRANSACTION_STATUS_LABEL = "Trạng thái";

/** Cột của bảng theo thứ tự hiện — cũng là danh sách "Ẩn hiện cột"; thời điểm là link sang chi tiết nên luôn hiện. */
export const BANK_TRANSACTION_COLUMN_KEYS = [
  "transactionAt",
  "status",
  "direction",
  "amount",
  "content",
  "customer",
] as const;
export type BankTransactionColumn = (typeof BANK_TRANSACTION_COLUMN_KEYS)[number];
export const BANK_TRANSACTION_LOCKED_COLUMNS: readonly BankTransactionColumn[] = ["transactionAt"];
export const BANK_TRANSACTION_COLUMN_LABELS = {
  transactionAt: BANK_TRANSACTION_LABELS.columnTime,
  direction: BANK_TRANSACTION_LABELS.direction.column,
  amount: "Số tiền",
  content: "Nội dung chuyển khoản",
  customer: BANK_TRANSACTION_LABELS.columnCustomer,
  status: BANK_TRANSACTION_STATUS_LABEL,
} satisfies Record<BankTransactionColumn, string>;

/**
 * 6 cột dữ liệu — ngày giao dịch là link sang chi tiết (bấm cả dòng cũng mở chi tiết, `onRowClick`); cột "Thao tác"
 * do trang thêm (`rowActionsColumn`).
 */
export const BANK_TRANSACTION_COLUMNS: ColumnDef<BankTransaction>[] = [
  {
    key: "transactionAt",
    header: BANK_TRANSACTION_LABELS.columnTime,
    cell: (row) => (
      <Link
        href={BANK_TRANSACTION_ROUTES.detail(row.id)}
        onClick={(event) => event.stopPropagation()}
        className="text-accent-text text-[0.8125rem] font-medium whitespace-nowrap tabular-nums hover:underline"
      >
        {formatDateTime(row.transactionAt ?? row.receivedAt)}
      </Link>
    ),
  },
  {
    key: "status",
    header: BANK_TRANSACTION_STATUS_LABEL,
    cell: (row) => <BankTransactionStatusDot status={row.status} direction={row.direction} />,
  },
  {
    key: "direction",
    header: BANK_TRANSACTION_LABELS.direction.column,
    cell: (row) => (
      <span className={CELL.text}>{BANK_TRANSACTION_LABELS.direction.labels[row.direction]}</span>
    ),
  },
  {
    key: "amount",
    header: "Số tiền",
    align: "right",
    cell: (row) => <span className={CELL.number}>{formatMoney(row.amount, row.currency)}</span>,
  },
  {
    key: "content",
    header: "Nội dung chuyển khoản",
    className: "min-w-72",
    cell: (row) => (
      <div className="flex flex-col whitespace-normal">
        <span
          title={row.content ?? undefined}
          className={`${MONO} text-ink-primary line-clamp-2 text-[0.8125rem] break-words`}
        >
          {row.content ?? "—"}
        </span>
        {row.status === "NEEDS_REVIEW" && row.reviewReason && (
          <span className="text-ink-secondary text-xs">{reviewReasonText(row.reviewReason)}</span>
        )}
      </div>
    ),
  },
  {
    // K2: giao dịch đã ghi (APPLIED) mang khách của phiếu thu (BE lấy từ lần khớp); chưa ghi thì là khách hệ thống đoán
    key: "customer",
    header: BANK_TRANSACTION_LABELS.columnCustomer,
    cell: (row) =>
      row.customerName || row.customerCode ? (
        <div className="flex flex-col">
          <span className={`${CELL.name} line-clamp-2`}>
            <CustomerName
              id={row.customerId}
              name={row.customerName}
              code={row.customerCode}
              className={CELL.name}
            />
            {row.status !== "APPLIED" && (
              <span className="text-ink-tertiary text-xs font-normal">
                {" "}
                · {BANK_TRANSACTION_LABELS.customerHint}
              </span>
            )}
          </span>
          {row.customerName && row.customerCode && (
            <span className={CELL.sub}>{row.customerCode}</span>
          )}
        </div>
      ) : (
        <span className="text-ink-tertiary">—</span>
      ),
  },
];
