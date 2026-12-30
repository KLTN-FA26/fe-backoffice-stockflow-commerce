"use client";

import { useState } from "react";
import Link from "next/link";
import { FileDown, Info, ListChecks } from "lucide-react";

import { RECEIVABLES_LABELS as L } from "@/constants/labels-payment";
import { RECEIVABLES_CREDIT_LABELS as RC } from "@/constants/labels-payment-credit";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { formatCompactPair, formatMoney } from "@/lib/format/money";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { creditUsedPercent, debtSplit } from "../selectors";

import { MONO } from "./copy";
import { DebtReconciliationDialog, useCanReconcileDebt } from "./DebtReconciliationAction";
import { DateCell, MoneyCell } from "./primitives";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { Receivable } from "../types";

/**
 * The first four figures read as one sentence: owes this much, of which this much is late, the oldest by so many days, the
 * rest is not due yet. The age groups and credit figures stay one click away in "Chọn cột hiển thị"; a customer's own
 * page shows them for that customer.
 */
export const RECEIVABLE_COLUMNS = [
  "customer",
  "totalOwed",
  "overdue",
  "late",
  "notYetDue",
  "owed",
  "signingOverdue",
  "d1to30",
  "d31to60",
  "d61to90",
  "over90",
  "creditLimit",
  "creditRemaining",
  "oldestDueOn",
  "installmentCount",
  "actions",
] as const;
export type ReceivableColumn = (typeof RECEIVABLE_COLUMNS)[number];
export const RECEIVABLE_DEFAULT_COLUMNS: readonly ReceivableColumn[] = [
  "customer",
  "totalOwed",
  "overdue",
  "late",
  "notYetDue",
  "actions",
];
export const RECEIVABLE_LOCKED_COLUMNS: readonly ReceivableColumn[] = ["customer", "actions"];
export const RECEIVABLE_COLUMN_LABELS: Record<ReceivableColumn, string> = {
  customer: L.customer,
  totalOwed: L.totalOwed,
  overdue: L.overdue,
  late: L.late,
  notYetDue: L.notYetDue,
  owed: L.owed,
  signingOverdue: L.signingOverdue,
  d1to30: L.d1to30,
  d31to60: L.d31to60,
  d61to90: L.d61to90,
  over90: L.over90,
  creditLimit: L.creditLimit,
  creditRemaining: RC.column,
  oldestDueOn: L.oldestDue,
  installmentCount: L.installmentCount,
  actions: L.actions,
};

/** Tiền một ô; 0 hiện mờ để mắt dừng ở ô có nợ. */
export function Amount({ value, currency = "VND" }: { value: number; currency?: string }) {
  return value > 0 ? (
    <MoneyCell amount={value} currency={currency} />
  ) : (
    <span className={`text-ink-tertiary ${MONO}`}>0</span>
  );
}

/** A figure with, under it, a word on what it holds. */
function AmountWith({ row, value, sub }: { row: Receivable; value: number; sub: ReactNode }) {
  return (
    <span className="flex flex-col items-end">
      <Amount value={value} currency={row.currency} />
      {sub && <span className={`${CELL.sub} tabular-nums`}>{sub}</span>}
    </span>
  );
}

/** Goods still to be delivered: what keeps a customer who owes nothing yet in this list (BE `exposure` − `receivable`). */
function TotalCell({ row }: { row: Receivable }) {
  const { total } = debtSplit(row);
  const undelivered = total > 0 ? 0 : (row.exposure ?? 0);
  return (
    <AmountWith
      row={row}
      value={total}
      sub={undelivered > 0 && L.undelivered(formatMoney(undelivered, row.currency))}
    />
  );
}

/** Late payments due on signing are counted in and named: they are no receivable, and they stop the next contract. */
function OverdueCell({ row }: { row: Receivable }) {
  return (
    <AmountWith
      row={row}
      value={debtSplit(row).overdue}
      sub={
        row.signingOverdue > 0 && L.ofWhichSigning(formatMoney(row.signingOverdue, row.currency))
      }
    />
  );
}

/** Red past 90 days, the last age group of the report; the words carry the number, the colour only draws the eye. */
function LateCell({ days }: { days: number | null }) {
  if (days === null) return <EmptyCell />;
  return (
    <span
      className={`text-[0.8125rem] font-medium tabular-nums ${days > 90 ? "text-danger" : "text-ink-primary"}`}
    >
      {L.lateDays(days)}
    </span>
  );
}

/** Dấu "i" cạnh tiêu đề cột, rê / focus để đọc chú thích (bo-23: "Quá hạn" và "Đợt ký quá hạn" khác nhau). */
function HeaderHint({ column, text }: { column: string; text: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={L.hintLabel(column)}
            className="text-ink-tertiary hover:text-ink-primary rounded-(--r-sm) p-0.5"
          >
            <Info className="size-3" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-72 text-left whitespace-normal">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Hạn mức đã dùng bằng số tuyệt đối "210 tr / 1,5 tỷ" (BE `creditUsed` = dư nợ tính hạn mức, accounting plan 2.2) và
 * "Đã dùng x%" nhỏ bên dưới; vượt 100% thì số % đỏ. BE cũ chưa gửi dư nợ → chỉ hạn mức.
 */
function CreditLimitCell({ row }: { row: Receivable }) {
  if (row.creditLimit == null) return <span className="text-ink-tertiary">{L.noCreditLimit}</span>;
  const percent = creditUsedPercent(row);
  const used = row.creditUsed ?? row.exposure;
  return (
    <span className="flex flex-col items-end">
      {used == null ? (
        <MoneyCell amount={row.creditLimit} currency={row.currency} />
      ) : (
        <span className={`${CELL.number} whitespace-nowrap`}>
          {formatCompactPair(used, row.creditLimit, row.currency)}
        </span>
      )}
      {percent !== null && (
        <span
          title={L.creditUsedTitle}
          className={`text-xs tabular-nums ${percent > 100 ? "text-danger font-medium" : "text-ink-tertiary"}`}
        >
          {L.creditUsed(percent)}
        </span>
      )}
    </span>
  );
}

/** "⋯" của dòng khách: xem các đợt còn nợ; đối chiếu công nợ (chọn kỳ, tải biên bản) khi có quyền. */
function ReceivableRowActions({ row }: { row: Receivable }) {
  const canReconcile = useCanReconcileDebt();
  const [open, setOpen] = useState(false);
  const name = row.customerName ?? row.customerCode ?? L.customer;
  const actions: RowAction[] = [
    {
      label: L.viewOwing,
      icon: ListChecks,
      href: PAYMENT_ROUTES.installments.owingByCustomer(row.customerId),
    },
  ];
  if (canReconcile)
    actions.push({ label: L.reconciliation, icon: FileDown, onSelect: () => setOpen(true) });
  return (
    <RowActionsMenu label={L.rowActions(name)} actions={actions}>
      {canReconcile && (
        <DebtReconciliationDialog
          customerId={row.customerId}
          customerName={name}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </RowActionsMenu>
  );
}

/** Cột công nợ phải thu theo khách (BO-UX-37, bo-23); `lateDaysOf` is how long a customer's oldest late payment is late. */
export function buildReceivableColumns(
  lateDaysOf: (row: Receivable) => number | null,
): ColumnDef<Receivable>[] {
  return moneyTableColumns<Receivable>(
    [
      {
        key: "customer",
        header: L.customer,
        className: "min-w-46 whitespace-normal",
        cell: (row) => (
          <Link
            href={PAYMENT_ROUTES.receivablesOf(row.customerId)}
            className="flex flex-col hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="text-accent-text font-medium">{row.customerName ?? L.customer}</span>
            {(row.customerCode || row.taxCode) && (
              <span className="text-ink-tertiary text-xs">
                {[row.customerCode, row.taxCode && `${L.taxCode} ${row.taxCode}`]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </Link>
        ),
      },
      {
        key: "totalOwed",
        header: L.totalOwed,
        align: "right",
        headerFilter: <HeaderHint column={L.totalOwed} text={L.totalOwedHint} />,
        cell: (row) => <TotalCell row={row} />,
      },
      {
        key: "overdue",
        header: L.overdue,
        align: "right",
        cell: (row) => <OverdueCell row={row} />,
      },
      {
        key: "late",
        header: L.late,
        align: "right",
        cell: (row) => <LateCell days={lateDaysOf(row)} />,
      },
      {
        key: "notYetDue",
        header: L.notYetDue,
        align: "right",
        cell: (row) => <Amount value={debtSplit(row).notYetDue} currency={row.currency} />,
      },
      {
        key: "owed",
        header: L.owed,
        align: "right",
        headerFilter: <HeaderHint column={L.owed} text={L.owedHint} />,
        cell: (row) => <Amount value={row.owed} currency={row.currency} />,
      },
      {
        key: "signingOverdue",
        header: L.signingOverdue,
        align: "right",
        headerFilter: <HeaderHint column={L.signingOverdue} text={L.signingOverdueHint} />,
        cell: (row) => <Amount value={row.signingOverdue} currency={row.currency} />,
      },
      {
        key: "d1to30",
        header: L.d1to30,
        align: "right",
        cell: (row) => <Amount value={row.aging?.d1to30 ?? 0} currency={row.currency} />,
      },
      {
        key: "d31to60",
        header: L.d31to60,
        align: "right",
        cell: (row) => <Amount value={row.aging?.d31to60 ?? 0} currency={row.currency} />,
      },
      {
        key: "d61to90",
        header: L.d61to90,
        align: "right",
        cell: (row) => <Amount value={row.aging?.d61to90 ?? 0} currency={row.currency} />,
      },
      {
        key: "over90",
        header: L.over90,
        align: "right",
        cell: (row) => <Amount value={row.aging?.over90 ?? 0} currency={row.currency} />,
      },
      {
        key: "creditLimit",
        header: L.creditLimit,
        headerFilter: <HeaderHint column={L.creditLimit} text={L.creditLimitHint} />,
        align: "right",
        cell: (row) => <CreditLimitCell row={row} />,
      },
      {
        // P8 (docs 15 §4.7, TT-12): khoản trừ còn lại của khách — KHÔNG trừ vào còn phải thu / tổng nợ / hạn mức; cột
        // "Khoản trừ còn lại" cũng có trong file Excel BE xuất (`/reports/receivables/export`)
        key: "creditRemaining",
        header: RC.column,
        align: "right",
        headerFilter: <HeaderHint column={RC.column} text={RC.hint} />,
        cell: (row) =>
          row.creditRemaining == null ? (
            <span className={`text-ink-tertiary ${MONO}`}>—</span>
          ) : (
            <Amount value={row.creditRemaining} currency={row.currency} />
          ),
      },
      {
        key: "oldestDueOn",
        header: L.oldestDue,
        align: "right",
        cell: (row) => <DateCell iso={row.oldestDueOn} />,
      },
      {
        key: "installmentCount",
        header: L.installmentCount,
        align: "right",
        cell: (row) => <span className={CELL.number}>{row.installmentCount ?? "—"}</span>,
      },
      { key: "actions", header: L.actions, cell: (row) => <ReceivableRowActions row={row} /> },
    ],
    { oldestDueOn: "date" },
  ).map((column) => (column.align === "right" ? { ...column, wrapHeader: true } : column));
}
