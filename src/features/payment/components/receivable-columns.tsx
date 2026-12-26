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
import { CELL } from "@/components/shared/column-helpers";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { creditUsedPercent } from "../selectors";

import { MONO } from "./copy";
import { DebtReconciliationDialog, useCanReconcileDebt } from "./DebtReconciliationAction";
import { DateCell, MoneyCell } from "./primitives";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { Receivable } from "../types";

export const RECEIVABLE_COLUMNS = [
  "customer",
  "owed",
  "totalOwed",
  "overdue",
  "signingOverdue",
  "creditRemaining",
  "notYetDue",
  "d1to30",
  "d31to60",
  "d61to90",
  "over90",
  "creditLimit",
  "oldestDueOn",
  "installmentCount",
  "actions",
] as const;
export type ReceivableColumn = (typeof RECEIVABLE_COLUMNS)[number];
/** Ẩn mặc định, bật lại qua Ẩn hiện cột; năm nhóm tuổi nợ hiện đủ, không gộp nhóm nào. */
const HIDDEN_BY_DEFAULT: readonly ReceivableColumn[] = [
  "signingOverdue",
  "creditRemaining",
  "creditLimit",
  "oldestDueOn",
  "installmentCount",
];
export const RECEIVABLE_DEFAULT_COLUMNS: readonly ReceivableColumn[] = RECEIVABLE_COLUMNS.filter(
  (column) => !HIDDEN_BY_DEFAULT.includes(column),
);
/** K3: "Tổng nợ" thêm sau khi người dùng có thể đã lưu cột — bản lưu cũ vẫn hiện nó (`useColumnVisibility.added`). */
export const RECEIVABLE_ADDED_COLUMNS: readonly ReceivableColumn[] = ["totalOwed"];
export const RECEIVABLE_LOCKED_COLUMNS: readonly ReceivableColumn[] = ["customer", "actions"];
export const RECEIVABLE_COLUMN_LABELS: Record<ReceivableColumn, string> = {
  customer: L.customer,
  owed: L.owed,
  totalOwed: L.totalOwed,
  overdue: L.overdue,
  signingOverdue: L.signingOverdue,
  creditRemaining: RC.column,
  notYetDue: L.notYetDue,
  d1to30: L.d1to30,
  d31to60: L.d31to60,
  d61to90: L.d61to90,
  over90: L.over90,
  creditLimit: L.creditLimit,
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

/** The note under a figure takes two lines ("Hàng chưa giao:" over its amount): on one it set the column's width. */
const NOTE_CLASS = "max-w-28 whitespace-normal";

/** A figure with, under it, an amount it leaves out. */
function AmountWith({ row, value, sub }: { row: Receivable; value: number; sub: ReactNode }) {
  return (
    <span className="flex flex-col items-end">
      <Amount value={value} currency={row.currency} />
      {sub}
    </span>
  );
}

/** Goods still to be delivered: what keeps a customer who owes nothing yet in this list (BE `exposure` − `receivable`). */
function OwedCell({ row }: { row: Receivable }) {
  const undelivered = row.owed > 0 ? 0 : (row.exposure ?? 0);
  return (
    <AmountWith
      row={row}
      value={row.owed}
      sub={
        undelivered > 0 && (
          <span className={`${CELL.sub} ${NOTE_CLASS}`}>
            {L.undelivered(formatMoney(undelivered, row.currency))}
          </span>
        )
      }
    />
  );
}

/** Late payments due on signing are no receivable (docs 15 §4.3) but do stop the customer's next contract: named here. */
function OverdueCell({ row }: { row: Receivable }) {
  return (
    <AmountWith
      row={row}
      value={row.overdue}
      sub={
        row.signingOverdue > 0 && (
          <span className={`text-warning-ink text-xs tabular-nums ${NOTE_CLASS}`}>
            {L.onSigning(formatMoney(row.signingOverdue, row.currency))}
          </span>
        )
      }
    />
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

/**
 * Cột công nợ phải thu theo khách (BO-UX-37, bo-23). An ageing report: eleven money columns of full "62.273.750 ₫" do not
 * fit 1160px however tight, so the table keeps its own sideways scroll with the customer pinned left and "⋯" pinned right
 * (`moneyTableColumns`); money headers take two lines so a long header does not widen its column past its figures.
 */
export const RECEIVABLE_COLUMN_DEFS: ColumnDef<Receivable>[] = moneyTableColumns<Receivable>(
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
      key: "owed",
      header: L.owed,
      align: "right",
      headerFilter: <HeaderHint column={L.owed} text={L.owedHint} />,
      cell: (row) => <OwedCell row={row} />,
    },
    {
      // Gồm cả đợt ký chưa trả (BE `totalOwed`): "Công nợ phải thu" thì không (docs 15 §4.3); đứng cạnh để không đọc nhầm
      key: "totalOwed",
      header: L.totalOwed,
      align: "right",
      headerFilter: <HeaderHint column={L.totalOwed} text={L.totalOwedHint} />,
      cell: (row) =>
        row.totalOwed == null ? (
          <span className={`text-ink-tertiary ${MONO}`}>—</span>
        ) : (
          <Amount value={row.totalOwed} currency={row.currency} />
        ),
    },
    {
      key: "overdue",
      header: L.overdue,
      align: "right",
      headerFilter: <HeaderHint column={L.overdue} text={L.overdueHint} />,
      cell: (row) => <OverdueCell row={row} />,
    },
    {
      // Đợt thu khi ký đã quá hạn: không nằm trong hai số công nợ (docs 15 §4.3) nhưng kiểm tra tín dụng của hợp đồng mới
      // tính là quá hạn. Cột riêng để so các khách; ẩn sẵn vì ô "Công nợ quá hạn" đã nêu.
      key: "signingOverdue",
      header: L.signingOverdue,
      align: "right",
      headerFilter: <HeaderHint column={L.signingOverdue} text={L.signingOverdueHint} />,
      cell: (row) => <Amount value={row.signingOverdue} currency={row.currency} />,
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
      key: "notYetDue",
      header: L.notYetDue,
      align: "right",
      cell: (row) => <Amount value={row.aging?.notYetDue ?? 0} currency={row.currency} />,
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
