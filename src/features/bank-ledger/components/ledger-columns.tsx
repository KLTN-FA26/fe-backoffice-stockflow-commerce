import Link from "next/link";
import { Ban, Eye, Landmark, Link2 } from "lucide-react";

import { BANK_TRANSACTION_LABELS, BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { PAYMENT_REFUND_PERMISSIONS } from "@/constants/permissions";

import { formatClock, formatDate } from "@/lib/format/date";

import { FullMoney } from "@/features/reporting";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL, LabelledCode, ToneDot } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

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
const LINK = "text-accent-text font-medium hover:underline";
/** Chứng từ dưới tên khách: dòng phụ 12px để cả mã nằm trên một dòng. */
const DOC_LINK = `${LINK} text-xs`;

/**
 * "Khách · chứng từ": khách (ghi "gợi ý" khi giao dịch còn chờ: BE mới đoán theo nội dung), phiếu thu (sang phiếu), phiếu hoàn
 * (sang Hoàn tiền của khách đó), số đơn (chữ thường: dòng không có mã đơn để mở).
 */
function PartyCell({ row }: { row: BankLedgerRow }) {
  const lines: React.ReactNode[] = [];
  if (row.customerName)
    lines.push(
      <span key="customer">
        <CustomerName id={row.customerId} name={row.customerName} className="font-medium" />
        {row.match === "UNMATCHED" && (
          <span className="text-ink-tertiary text-xs">
            {" "}
            · {BANK_TRANSACTION_LABELS.customerHint}
          </span>
        )}
      </span>,
    );
  if (row.receiptReference && row.receiptId)
    lines.push(
      <PermittedLink
        key="receipt"
        permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.receipts.detail(row.receiptId)}
        className={DOC_LINK}
        plainClassName="text-xs"
        onClick={(event) => event.stopPropagation()}
      >
        <LabelledCode label={L.receipt} code={row.receiptReference} />
      </PermittedLink>,
    );
  if (row.refundReference)
    lines.push(
      <PermittedLink
        key="refund"
        permission={PAYMENT_REFUND_PERMISSIONS.viewPage}
        href={
          row.customerId
            ? PAYMENT_ROUTES.refunds.byCustomer(row.customerId)
            : PAYMENT_ROUTES.refunds.list
        }
        className={DOC_LINK}
        plainClassName="text-xs"
        onClick={(event) => event.stopPropagation()}
      >
        <LabelledCode label={L.refund} code={row.refundReference} />
      </PermittedLink>,
    );
  if (row.orderNumber)
    lines.push(
      <span key="order" className="text-ink-secondary text-xs">
        <LabelledCode label={L.order} code={row.orderNumber} />
      </span>,
    );
  if (lines.length === 0) return <span className="text-ink-tertiary">{DASH}</span>;
  return (
    <span className="flex max-w-44 flex-col gap-0.5 text-[0.8125rem] break-words whitespace-normal">
      {lines}
    </span>
  );
}

/**
 * Cột của bảng từng giao dịch (mới nhất trước, đúng thứ tự BE). Vào / Ra là số đầy đủ canh phải; mỗi dòng mở được chi tiết
 * giao dịch ngân hàng (dữ liệu SePay + JSON gốc). Dòng còn chờ có việc của nó trong menu "⋯": tiền vào "Gán vào đợt" (ở trang
 * giao dịch, nơi thấy đủ nội dung và các đợt khớp), tiền ra "Bỏ qua".
 */
export function buildLedgerColumns(options: {
  canDecide: boolean;
  canOpenDebt: boolean;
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
          className={`${LINK} flex flex-col whitespace-nowrap tabular-nums`}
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
      cell: (row) => <span className={CELL.ref}>{row.providerTransactionId ?? DASH}</span>,
    },
    {
      key: "match",
      header: C.match,
      cell: (row) => {
        const pill = matchPill(row.match, row.direction);
        return <ToneDot tone={pill.tone} label={pill.label} />;
      },
    },
    {
      key: "content",
      header: C.content,
      wrapHeader: true,
      className: "min-w-36 max-w-44 whitespace-normal",
      cell: (row) => <span className={WRAPPED_MONO}>{row.content ?? DASH}</span>,
    },
    {
      key: "bank",
      header: C.bank,
      wrapHeader: true,
      className: "min-w-28 max-w-32 whitespace-normal",
      cell: (row) => {
        if (!row.gateway && !row.bankReference) return <span className={CELL.empty}>{DASH}</span>;
        return (
          <span className="flex flex-col gap-0.5">
            {row.gateway && <span className={CELL.text}>{row.gateway}</span>}
            {row.bankReference && (
              <span className={`${CELL.sub} font-mono whitespace-nowrap`}>{row.bankReference}</span>
            )}
          </span>
        );
      },
    },
    {
      key: "party",
      header: C.party,
      className: "min-w-40 max-w-44 whitespace-normal break-words",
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
    rowActionsColumn<BankLedgerRow>((row) => {
      const waiting = options.canDecide && row.match === "UNMATCHED";
      const actions: RowAction[] = [
        { label: L.viewDetail, icon: Eye, href: BANK_TRANSACTION_ROUTES.detail(row.id) },
      ];
      if (waiting && row.direction === "IN")
        actions.push({
          label: BANK_TRANSACTION_LABELS.assignAction,
          icon: Link2,
          href: BANK_TRANSACTION_ROUTES.detail(row.id),
        });
      if (options.canOpenDebt && row.customerId)
        actions.push({
          label: PAYMENT_LABELS.order.customerDebt,
          icon: Landmark,
          href: PAYMENT_ROUTES.receivablesOf(row.customerId),
        });
      if (waiting && row.direction === "OUT")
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
