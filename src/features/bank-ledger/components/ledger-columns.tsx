import Link from "next/link";
import { Ban, Eye } from "lucide-react";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { PAYMENT_REFUND_PERMISSIONS, REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";

import { formatClock, formatDate } from "@/lib/format/date";

import { FullMoney, MONO } from "@/features/reporting";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusTag } from "@/components/shared/StatusTag";

import { matchPill } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { BankLedgerRow } from "../types";

/** Nội dung CK dài xuống dòng trong cột hẹp, để cột Vào / Ra / Số dư luôn nằm trong màn hình. */
const WRAPPED_MONO =
  "block max-w-44 font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums break-words whitespace-normal";

const L = BANK_LEDGER_LABELS.table;
const C = L.columns;
const DASH = "—";
const LINK = "text-accent-text hover:underline";

/** "Khách · chứng từ": khách (sang công nợ), phiếu thu (sang phiếu), phiếu hoàn (sang Hoàn tiền), số đơn. */
function PartyCell({ row }: { row: BankLedgerRow }) {
  const lines: React.ReactNode[] = [];
  if (row.customerName && row.customerId)
    lines.push(
      <PermittedLink
        key="customer"
        permission={REPORTING_FINANCE_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.receivablesOf(row.customerId)}
        className={`${LINK} font-medium`}
        plainClassName="font-medium"
        onClick={(event) => event.stopPropagation()}
      >
        {row.customerName}
      </PermittedLink>,
    );
  else if (row.customerName)
    lines.push(
      <span key="customer" className="font-medium">
        {row.customerName}
      </span>,
    );
  if (row.receiptReference && row.receiptId)
    lines.push(
      <PermittedLink
        key="receipt"
        permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.receipts.detail(row.receiptId)}
        className={`${MONO} ${LINK}`}
        plainClassName={MONO}
        onClick={(event) => event.stopPropagation()}
      >
        {L.receiptOf(row.receiptReference)}
      </PermittedLink>,
    );
  if (row.refundReference)
    lines.push(
      <PermittedLink
        key="refund"
        permission={PAYMENT_REFUND_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.refunds.list}
        className={`${MONO} ${LINK}`}
        plainClassName={MONO}
        onClick={(event) => event.stopPropagation()}
      >
        {L.refundOf(row.refundReference)}
      </PermittedLink>,
    );
  if (row.orderNumber)
    lines.push(
      <span key="order" className={`${MONO} text-ink-secondary`}>
        {L.orderOf(row.orderNumber)}
      </span>,
    );
  if (lines.length === 0) return <span className="text-ink-tertiary">{DASH}</span>;
  return (
    <span className="flex max-w-40 flex-col gap-0.5 break-words whitespace-normal">{lines}</span>
  );
}

/**
 * Cột của bảng từng giao dịch (mới nhất trước, đúng thứ tự BE). Vào / Ra là số đầy đủ canh phải; mỗi dòng mở được chi tiết
 * giao dịch ngân hàng (dữ liệu SePay + JSON gốc). Dòng tiền ra chưa khớp có thêm "Đánh dấu bỏ qua" trong menu "⋯".
 */
export function buildLedgerColumns(options: {
  canIgnore: boolean;
  onIgnore: (row: BankLedgerRow) => void;
}): ColumnDef<BankLedgerRow>[] {
  return [
    {
      key: "transactionAt",
      header: C.time,
      cell: (row) => (
        <Link
          href={BANK_TRANSACTION_ROUTES.detail(row.id)}
          onClick={(event) => event.stopPropagation()}
          className={`${MONO} ${LINK} flex flex-col font-medium`}
        >
          {/* Date over time: one line made this the widest text column after the content */}
          <span>{formatDate(row.transactionAt)}</span>
          <span className="text-xs">{formatClock(row.transactionAt)}</span>
        </Link>
      ),
    },
    {
      key: "providerId",
      header: C.providerId,
      cell: (row) => <span className={MONO}>{row.providerTransactionId ?? DASH}</span>,
    },
    {
      key: "content",
      header: C.content,
      className: "min-w-36 max-w-44 whitespace-normal",
      cell: (row) => <span className={WRAPPED_MONO}>{row.content ?? DASH}</span>,
    },
    {
      key: "bank",
      header: C.bank,
      wrapHeader: true,
      className: "min-w-28 max-w-32 whitespace-normal",
      cell: (row) => {
        const text = [row.gateway, row.bankReference].filter(Boolean).join(" · ");
        return (
          <span className="text-ink-secondary block max-w-32 text-[0.8125rem] break-words">
            {text || DASH}
          </span>
        );
      },
    },
    {
      key: "party",
      header: C.party,
      className: "min-w-36 max-w-40 whitespace-normal break-words",
      cell: (row) => <PartyCell row={row} />,
    },
    {
      key: "in",
      header: C.in,
      align: "right",
      cell: (row) =>
        row.direction === "IN" ? (
          <FullMoney amount={row.amount} className="text-positive-ink" />
        ) : null,
    },
    {
      key: "out",
      header: C.out,
      align: "right",
      cell: (row) =>
        row.direction === "OUT" ? <FullMoney amount={row.amount} className="text-danger" /> : null,
    },
    {
      key: "balance",
      header: C.balance,
      align: "right",
      cell: (row) =>
        row.balance === null ? (
          <span className="text-ink-tertiary">{DASH}</span>
        ) : (
          <FullMoney amount={row.balance} />
        ),
    },
    {
      key: "match",
      header: C.match,
      cell: (row) => {
        const pill = matchPill(row.match);
        return <StatusTag tone={pill.tone}>{pill.label}</StatusTag>;
      },
    },
    rowActionsColumn<BankLedgerRow>((row) => {
      const actions: RowAction[] = [
        { label: L.viewDetail, icon: Eye, href: BANK_TRANSACTION_ROUTES.detail(row.id) },
      ];
      if (options.canIgnore && row.direction === "OUT" && row.match === "UNMATCHED")
        actions.push({
          label: L.ignore,
          icon: Ban,
          onSelect: () => options.onIgnore(row),
          danger: true,
        });
      return { label: L.rowActions(`${row.providerTransactionId ?? row.id}`), actions };
    }),
  ];
}
