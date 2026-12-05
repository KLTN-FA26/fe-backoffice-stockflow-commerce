"use client";

import { useRouter } from "next/navigation";

import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { formatDate } from "@/lib/format/date";

import { DataTable } from "@/components/shared/DataTable";

import { FullMoney, MONO } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FinanceInstallmentRow } from "../../types";

const L = FINANCE_REPORT_LABELS.customer;
const C = L.installmentsColumns;

const COLUMNS: ColumnDef<FinanceInstallmentRow>[] = [
  {
    key: "installment",
    header: C.installment,
    className: "min-w-44 whitespace-normal",
    cell: (row) => row.name,
  },
  {
    key: "order",
    header: C.order,
    className: "min-w-44 whitespace-normal",
    cell: (row) => (
      <span className="flex flex-col">
        <span className={MONO}>{row.orderNumber ?? "—"}</span>
        <span className="text-ink-tertiary text-xs">{row.contractNumber}</span>
      </span>
    ),
  },
  {
    key: "outstanding",
    header: C.outstanding,
    align: "right",
    cell: (row) => <FullMoney amount={row.outstanding} />,
  },
  {
    key: "dueDate",
    header: C.dueDate,
    align: "right",
    cell: (row) => (
      <span className="text-ink-secondary tabular-nums">
        {row.dueDate ? formatDate(row.dueDate) : "—"}
        {(row.daysOverdue ?? 0) > 0 && (
          <span className="text-danger ml-2 text-xs">
            {FINANCE_REPORT_LABELS.installments.daysOverdue(row.daysOverdue ?? 0)}
          </span>
        )}
      </span>
    ),
  },
];

/** Đợt chưa thu của khách theo hạn tăng dần (`set=OPEN&customerId`); bấm dòng → chi tiết đợt. */
export function CustomerInstallments({ rows }: { rows: readonly FinanceInstallmentRow[] }) {
  const router = useRouter();
  if (rows.length === 0) return <p className="text-ink-secondary text-sm">{L.noInstallments}</p>;
  return (
    <DataTable
      columns={COLUMNS}
      data={[...rows]}
      rowKey={(row) => row.id}
      caption={L.installmentsTitle}
      onRowClick={(row) => router.push(PAYMENT_ROUTES.installments.detail(row.id))}
      pageSize={FINANCE_LIMITS.customerInstallments}
    />
  );
}
