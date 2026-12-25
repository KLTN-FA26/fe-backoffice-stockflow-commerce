"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { OFFSET_RECEIPT_LABELS } from "@/constants/labels-payment-credit";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { formatDate } from "@/lib/format/date";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import { FullMoney, MONO } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerReceipt } from "../../types";

const L = FINANCE_REPORT_LABELS.customer;
const C = L.receiptsColumns;

/** "ID SePay · mã tham chiếu" — link sang giao dịch ngân hàng đầy đủ; phiếu lập tay không có giao dịch. */
function SepayCell({ receipt }: { receipt: CustomerReceipt }) {
  const bank = receipt.bankTransaction;
  // P8 (TT-16): phiếu đối trừ khoản trừ không qua ngân hàng
  if (receipt.kind === "OFFSET")
    return <span className="text-ink-tertiary">{OFFSET_RECEIPT_LABELS.noBankTransaction}</span>;
  if (!bank) return <span className="text-ink-tertiary">{L.manualReceipt}</span>;
  return (
    <Link
      href={BANK_TRANSACTION_ROUTES.detail(bank.id)}
      onClick={(event) => event.stopPropagation()}
      className={`${MONO} text-accent-text hover:underline`}
    >
      {[bank.providerTransactionId, bank.bankReference].filter(Boolean).join(" · ") || bank.id}
    </Link>
  );
}

const COLUMNS: ColumnDef<CustomerReceipt>[] = [
  {
    key: "receipt",
    header: C.receipt,
    cell: (row) => (
      <PermittedLink
        permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.receipts.detail(row.receiptId)}
        className={`${row.reference ? CELL.code : "text-accent-text font-medium"} hover:underline`}
        plainClassName={row.reference ? CELL.ref : CELL.name}
        onClick={(event) => event.stopPropagation()}
      >
        {row.reference ?? OFFSET_RECEIPT_LABELS.referenceFallback}
      </PermittedLink>
    ),
  },
  {
    key: "receivedOn",
    header: C.receivedOn,
    cell: (row) => <span className={CELL.date}>{formatDate(row.receivedOn)}</span>,
  },
  {
    key: "amount",
    header: C.amount,
    align: "right",
    cell: (row) => <FullMoney amount={row.amount} />,
  },
  { key: "sepay", header: C.sepay, cell: (row) => <SepayCell receipt={row} /> },
  {
    key: "bank",
    header: C.bank,
    cell: (row) => row.bankTransaction?.gateway ?? <span className="text-ink-tertiary">—</span>,
  },
];

/** Tiền đã thu của khách kèm dữ liệu SePay của giao dịch sinh ra phiếu; bấm dòng → phiếu thu. */
export function CustomerReceipts({ rows }: { rows: readonly CustomerReceipt[] }) {
  const router = useRouter();
  if (rows.length === 0) return <p className="text-ink-secondary text-sm">{L.noReceipts}</p>;
  return (
    <DataTable
      columns={COLUMNS}
      data={[...rows]}
      rowKey={(row) => row.receiptId}
      label={L.receiptsTitle}
      onRowClick={(row) => router.push(PAYMENT_ROUTES.receipts.detail(row.receiptId))}
      pageSize={FINANCE_LIMITS.customerReceipts}
    />
  );
}
