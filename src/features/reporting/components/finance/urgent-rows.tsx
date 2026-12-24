import Link from "next/link";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { CodeText } from "@/components/shared/CodeText";
import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FinanceInstallmentRow, UrgentBankTransaction, UrgentEInvoice } from "../../types";

const L = FINANCE_REPORT_LABELS.home;

/** Một việc của "Cần xử lý hôm nay": loại việc, chi tiết một dòng, đích khi bấm (trang chi tiết có sẵn). */
export interface UrgentRow {
  readonly key: string;
  readonly kind: string;
  readonly detail: string;
  readonly href: string;
}

export function bankRow(item: UrgentBankTransaction): UrgentRow {
  const parts = [
    formatMoney(item.amount, item.currency),
    item.content ? `“${item.content}”` : null,
    item.gateway,
    formatDateTime(item.transactionAt ?? item.receivedAt),
  ];
  return {
    key: `bank-${item.id}`,
    kind: L.unmatchedKind,
    detail: parts.filter(Boolean).join(" · "),
    href: BANK_TRANSACTION_ROUTES.detail(item.id),
  };
}

export function installmentRow(item: FinanceInstallmentRow): UrgentRow {
  const parts = [
    item.orderNumber ?? item.contractNumber,
    item.customerName,
    formatMoney(item.outstanding, "VND"),
    item.daysOverdue ? L.lateDays(item.daysOverdue) : null,
  ];
  return {
    key: `inst-${item.id}`,
    kind: L.overdueKind,
    detail: parts.filter(Boolean).join(" · "),
    href: PAYMENT_ROUTES.installments.detail(item.id),
  };
}

export function invoiceRow(item: UrgentEInvoice): UrgentRow {
  const parts = [
    L.invoiceNo(item.invoiceNumber ? String(item.invoiceNumber) : item.code),
    item.buyerName,
    item.rejectionCode,
  ];
  return {
    key: `inv-${item.id}`,
    kind: L.rejectedKind,
    detail: parts.filter(Boolean).join(" · "),
    href: EINVOICE_ROUTES.detail(item.id),
  };
}

export const URGENT_COLUMNS: ColumnDef<UrgentRow>[] = [
  {
    key: "kind",
    header: L.kind,
    className: "w-56 whitespace-normal",
    cell: (row) => (
      <Link
        href={row.href}
        aria-label={`${row.kind}: ${row.detail}`}
        className="text-accent-text font-medium hover:underline"
        onClick={(event) => event.stopPropagation()}
      >
        {row.kind}
      </Link>
    ),
  },
  {
    key: "detail",
    header: L.detail,
    className: "whitespace-normal",
    cell: (row) => (
      <span className={`${CELL.text} tabular-nums`}>
        <CodeText>{row.detail}</CodeText>
      </span>
    ),
  },
];
