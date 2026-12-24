"use client";

import Link from "next/link";
import { CalendarX2 } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { todayIso } from "@/lib/date-range";
import { formatDate, formatDayMonth } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";

import { remainderNoDueLabel } from "../installment-split";
import {
  blocksHandover,
  handoverGrantedUnpaid,
  daysOverdue,
  deliveryBatchLabel,
  installmentMilestoneLabel,
} from "../selectors";

import {
  CodeLink,
  DateCell,
  HandoverGateBadge,
  InstallmentLabel,
  InstallmentStatusDot,
  MoneyCell,
} from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Installment } from "../types";

const C = PAYMENT_LIST_LABELS.installmentColumns;
const L = PAYMENT_LABELS.installments;

/** Cột có thể sắp xếp theo BE (`InstallmentService.SORT`). */
export const INSTALLMENT_SORTABLE = new Set(["dueDate", "amount", "status"]);

/**
 * Thứ tự cột (BO-UX-38): hạn trả, số tiền rồi còn phải thu ngay sau đợt — kế toán nhìn các số đó trước, hợp đồng / mốc /
 * đơn sau; "Số tiền" đứng trước "Còn phải thu" như đọc một chứng từ (accounting plan 1.2). Cột thao tác ghim phải (L-2).
 */
export const INSTALLMENT_COLUMNS = [
  "contract",
  "status",
  "customer",
  "installment",
  "dueDate",
  "amount",
  "reduced",
  "outstanding",
  "paid",
  "order",
  "milestone",
  "batch",
  "actions",
] as const;
export type InstallmentColumn = (typeof INSTALLMENT_COLUMNS)[number];
/**
 * Ẩn mặc định, bật lại qua Ẩn hiện cột: "Đợt giao" (chỉ cần khi soát chặn bàn giao), "Đã thu" (= số tiền − còn phải
 * thu), "Mốc" (tên đợt đã nói mốc) và "Đơn hàng" (hợp đồng đã dẫn tới đơn) — để bảng vừa 1440px, cột "Thao tác" không
 * đè lên "Trạng thái" (bo-22; tên đợt một dòng từ accounting plan 1.2 làm bảng rộng thêm).
 */
const HIDDEN_BY_DEFAULT: readonly InstallmentColumn[] = [
  "batch",
  "paid",
  "milestone",
  "order",
  // P8: chỉ đơn có bớt / đóng phần còn lại mới có số — bật qua Ẩn hiện cột; màn một đơn tự hiện khi có (OrderInstallmentsView)
  "reduced",
];
export const INSTALLMENT_DEFAULT_COLUMNS: readonly InstallmentColumn[] = INSTALLMENT_COLUMNS.filter(
  (column) => !HIDDEN_BY_DEFAULT.includes(column),
);
export const INSTALLMENT_LOCKED_COLUMNS: readonly InstallmentColumn[] = ["contract", "actions"];
export const INSTALLMENT_COLUMN_LABELS: Record<InstallmentColumn, string> = C;

/**
 * Trạng thái THẬT của đợt (Đến hạn / Thanh toán một phần…) + nhãn "Quá hạn N ngày" khi có cờ `overdue` (BO-UX-37):
 * quá hạn không thay mất "thanh toán một phần". Chữ màu ink, tông nằm ở icon. Đợt đã tới mốc (DUE) mà hạn trả còn ở phía
 * trước đọc "Chờ thu · hạn dd/MM" — "Đến hạn" chỉ khi hạn là hôm nay (accounting plan 1.2). Mỗi nhãn một dòng, không
 * cắt chữ; "Quá hạn N ngày" nằm dòng dưới để cột không đẩy bảng tràn ngang ở 1440px.
 */
export function InstallmentStatusCell({ row }: { row: Installment }) {
  const waiting = row.status === "DUE" && !!row.dueDate && row.dueDate > todayIso();
  return (
    <span className="inline-flex flex-col items-start gap-0.5 whitespace-nowrap">
      <InstallmentStatusDot
        status={row.status}
        label={waiting && row.dueDate ? L.waitingDue(formatDayMonth(row.dueDate)) : undefined}
      />
      {row.overdue && (
        <span className="text-ink-primary inline-flex items-center gap-1 text-xs font-medium">
          <CalendarX2 className="text-dot-danger size-3.5" aria-hidden="true" />
          {PAYMENT_LIST_LABELS.overdueDays(daysOverdue(row))}
        </span>
      )}
    </span>
  );
}

/**
 * Đợt chưa có hạn trả: đợt trả trước khi giao nói nó chờ đợt giao nào thay vì "Chưa có hạn" (accounting plan 1.2); đợt con
 * "phần còn lại" nói nó chờ giao bù (P8, BR-38, TT-21).
 */
function noDueDateLabel(row: Installment): string {
  const remainder = remainderNoDueLabel(row);
  if (remainder) return remainder;
  if (row.milestone !== "BEFORE_DELIVERY") return L.noDueDate;
  return row.deliveryBatchSeq != null ? L.beforeBatch(row.deliveryBatchSeq) : L.beforeDelivery;
}

/**
 * Cột bảng đợt thanh toán (docs 15 §5.1). `actions` là ô thao tác của từng dòng (lập phiếu thu); `omit` bỏ cột lặp
 * lại trên trang chỉ một đơn (BO-UX-42: hợp đồng, đơn, khách giống nhau ở mọi dòng).
 */
export function buildInstallmentColumns(
  actions?: (row: Installment) => React.ReactNode,
  omit: readonly InstallmentColumn[] = [],
): ColumnDef<Installment>[] {
  const columns: ColumnDef<Installment>[] = [
    {
      key: "contract",
      header: C.contract,
      cell: (row) => (
        <CodeLink href={PAYMENT_ROUTES.installments.detail(row.installmentId)}>
          {row.contractNumber}
        </CodeLink>
      ),
    },
    {
      key: "status",
      header: C.status,
      sortable: true,
      cell: (row) => <InstallmentStatusCell row={row} />,
    },
    {
      key: "customer",
      header: C.customer,
      cell: (row) => (
        <CustomerName
          id={row.customerId}
          name={row.customerName}
          code={row.customerCode}
          className={CELL.name}
        />
      ),
    },
    {
      key: "installment",
      header: C.installment,
      // Tên đợt một dòng (accounting plan 1.2): dài thì cắt, rê chuột đọc đủ (cột tên của `moneyTableColumns`)
      // Trang một đơn bỏ cột hợp đồng (link chi tiết): tên đợt thành link thay
      // S07-1: bỏ cả cột mốc / đợt giao thì mốc, đợt giao gắn kèm và cờ chặn bàn giao chuyển xuống dòng phụ dưới tên đợt.
      cell: (row) => {
        const name = omit.includes("contract") ? (
          <Link
            href={PAYMENT_ROUTES.installments.detail(row.installmentId)}
            className="text-accent-text font-medium hover:underline"
          >
            <InstallmentLabel installment={row} />
          </Link>
        ) : (
          <span className={CELL.name}>
            <InstallmentLabel installment={row} />
          </span>
        );
        const milestone = omit.includes("milestone");
        const batch = omit.includes("batch") && row.deliveryBatchSeq != null;
        const gate = omit.includes("batch") && (blocksHandover(row) || handoverGrantedUnpaid(row));
        if (!milestone && !batch && !gate) return name;
        return (
          <span className="flex flex-col gap-0.5">
            {name}
            <span className="text-ink-secondary flex flex-col items-start gap-0.5 text-xs">
              {milestone && <span>{installmentMilestoneLabel(row)}</span>}
              {batch && <span>{deliveryBatchLabel(row)}</span>}
              {gate && <HandoverGateBadge installment={row} />}
            </span>
          </span>
        );
      },
    },
    {
      key: "dueDate",
      header: C.dueDate,
      sortable: true,
      align: "right",
      // Đợt quá hạn: hạn trả chữ đỏ kèm icon — tín hiệu nằm ở ô, không tô cả dòng (data-table-mode-a)
      cell: (row) =>
        row.dueDate ? (
          row.overdue ? (
            <span className="text-danger inline-flex items-center gap-1 font-medium tabular-nums">
              <CalendarX2 className="size-3.5" aria-hidden="true" />
              {formatDate(row.dueDate)}
            </span>
          ) : (
            <DateCell iso={row.dueDate} />
          )
        ) : (
          <span className="text-ink-tertiary">{noDueDateLabel(row)}</span>
        ),
    },
    {
      key: "amount",
      header: C.amount,
      sortable: true,
      align: "right",
      cell: (row) => <MoneyCell amount={row.amount} currency={row.currency} />,
    },
    {
      key: "reduced",
      header: C.reduced,
      align: "right",
      // P8 (docs 15 BR-37, BR-16): bớt phần giao thiếu / đóng phần còn lại trừ thẳng vào đợt — 0 thì để trống cho dễ đọc
      cell: (row) =>
        row.reducedAmount > 0 ? (
          <MoneyCell amount={row.reducedAmount} currency={row.currency} />
        ) : (
          <span className="text-ink-tertiary">—</span>
        ),
    },
    {
      key: "outstanding",
      header: C.outstanding,
      align: "right",
      cell: (row) => <MoneyCell amount={row.outstanding} currency={row.currency} />,
    },
    {
      key: "paid",
      header: C.paid,
      align: "right",
      cell: (row) => <MoneyCell amount={row.paidAmount} currency={row.currency} />,
    },
    {
      key: "order",
      header: C.order,
      // AUTH-8: người xem không mở được trang đơn thì số đơn chỉ là chữ
      cell: (row) => (
        <CodeLink
          href={ADMIN_ROUTES.orders.detail(row.orderId)}
          permission={ORDER_PERMISSIONS.viewPage}
        >
          {row.orderNumber}
        </CodeLink>
      ),
    },
    { key: "milestone", header: C.milestone, cell: (row) => installmentMilestoneLabel(row) },
    {
      key: "batch",
      header: C.batch,
      cell: (row) => (
        <span className="text-ink-secondary inline-flex items-center gap-2">
          {deliveryBatchLabel(row)}
          <HandoverGateBadge installment={row} />
        </span>
      ),
    },
  ];
  if (actions)
    columns.push({
      key: "actions",
      header: C.actions,
      align: "right",
      sticky: "right",
      className: "w-20",
      cell: actions,
    });
  const shown = columns.filter((column) => !omit.some((key) => key === column.key));
  // Trang chỉ một đơn không có cột hợp đồng: "Đợt" là cột định danh, trạng thái đứng ngay sau nó
  const status = shown.findIndex((column) => column.key === "status");
  if (status === 0) shown.splice(1, 0, ...shown.splice(0, 1));
  return moneyTableColumns(shown, {
    contract: "code",
    dueDate: "date",
    order: "code",
    batch: "status",
  });
}
