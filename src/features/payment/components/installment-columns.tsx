"use client";

import { Fragment } from "react";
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
 * đơn sau. Các cột tiền đọc trái sang phải như một phép tính: số tiền, đã giảm, đã thu, còn phải thu ("Đã thu" ẩn mặc định
 * ở danh sách nên hai cột đầu vẫn sát nhau). Cột thao tác ghim phải (L-2).
 */
export const INSTALLMENT_COLUMNS = [
  "contract",
  "status",
  "customer",
  "installment",
  "dueDate",
  "amount",
  "reduced",
  "paid",
  "outstanding",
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
/** The code, and the name that opens the installment: without them a row says nothing and leads nowhere. */
export const INSTALLMENT_LOCKED_COLUMNS: readonly InstallmentColumn[] = [
  "contract",
  "installment",
  "actions",
];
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
 * "phần còn lại" nói nó chờ giao bù (P8, BR-38, TT-21); đợt khác đọc quy tắc hạn trả của hợp đồng khi trang có.
 */
function noDueDateLabel(row: Installment, dueRule?: string): string {
  const remainder = remainderNoDueLabel(row);
  if (remainder) return remainder;
  if (row.milestone !== "BEFORE_DELIVERY") return dueRule || L.noDueDate;
  return row.deliveryBatchSeq != null ? L.beforeBatch(row.deliveryBatchSeq) : L.beforeDelivery;
}

/** Điều hợp đồng ghi về một đợt: phần trăm, và quy tắc hạn trả ("Sau giao · đợt 2 · 30 ngày") khi chưa có ngày. */
export interface InstallmentContractLine {
  percent?: number | null;
  dueRule?: string;
}

/** Dòng phụ dưới tên đợt: mốc · phần trăm theo hợp đồng · đợt giao gắn kèm, rồi cờ chặn bàn giao ở dòng riêng. */
function InstallmentSubLine({
  row,
  parts,
  gate,
}: {
  row: Installment;
  parts: readonly string[];
  gate: boolean;
}) {
  return (
    <span className="text-ink-secondary flex flex-col items-start gap-0.5 text-xs whitespace-normal">
      {parts.length > 0 && (
        <span className="flex flex-wrap gap-x-1.5">
          {parts.map((part, index) => (
            <Fragment key={part}>
              {index > 0 && <span aria-hidden="true">·</span>}
              <span>{part}</span>
            </Fragment>
          ))}
        </span>
      )}
      {gate && <HandoverGateBadge installment={row} />}
    </span>
  );
}

/**
 * Cột bảng đợt thanh toán (docs 15 §5.1). `actions` là ô thao tác của từng dòng (lập phiếu thu); `omit` bỏ cột lặp
 * lại trên trang chỉ một đơn (BO-UX-42: hợp đồng, đơn, khách giống nhau ở mọi dòng); `contractLineOf` là điều hợp đồng ghi
 * về đợt, chỉ trang một đơn mới có.
 */
export function buildInstallmentColumns(
  actions?: (row: Installment) => React.ReactNode,
  omit: readonly InstallmentColumn[] = [],
  contractLineOf?: (row: Installment) => InstallmentContractLine | undefined,
): ColumnDef<Installment>[] {
  // Trang chỉ một đơn: "Đợt" là cột định danh, có dòng phụ, nên lấy phần bề ngang còn lại thay vì bó 160px.
  const oneOrder = omit.includes("contract");
  const columns: ColumnDef<Installment>[] = [
    {
      key: "contract",
      header: C.contract,
      cell: (row) => (
        <CodeLink
          href={ADMIN_ROUTES.orders.contract(row.orderId)}
          permission={ORDER_PERMISSIONS.viewPage}
        >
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
      // S07-1: bỏ cả cột mốc / đợt giao thì mốc, đợt giao gắn kèm và cờ chặn bàn giao chuyển xuống dòng phụ dưới tên đợt.
      cell: (row) => {
        const name = (
          <Link
            href={PAYMENT_ROUTES.installments.detail(row.installmentId)}
            className="text-accent-text font-medium hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            <InstallmentLabel installment={row} />
          </Link>
        );
        const percent = contractLineOf?.(row)?.percent;
        const parts = [
          omit.includes("milestone") ? installmentMilestoneLabel(row) : null,
          percent != null ? `${percent}%` : null,
          omit.includes("batch") && row.deliveryBatchSeq != null ? deliveryBatchLabel(row) : null,
        ].filter((part): part is string => part !== null);
        const gate = omit.includes("batch") && (blocksHandover(row) || handoverGrantedUnpaid(row));
        if (parts.length === 0 && !gate) return name;
        return (
          <span className="flex flex-col gap-0.5">
            {name}
            <InstallmentSubLine row={row} parts={parts} gate={gate} />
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
          <span className="text-ink-tertiary">
            {noDueDateLabel(row, contractLineOf?.(row)?.dueRule)}
          </span>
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
      key: "paid",
      header: C.paid,
      align: "right",
      cell: (row) => <MoneyCell amount={row.paidAmount} currency={row.currency} />,
    },
    {
      key: "outstanding",
      header: C.outstanding,
      align: "right",
      cell: (row) => <MoneyCell amount={row.outstanding} currency={row.currency} />,
    },
    {
      key: "order",
      header: C.order,
      // AUTH-8: người xem không mở được trang đơn thì số đơn chỉ là chữ
      cell: (row) => (
        <CodeLink
          href={ADMIN_ROUTES.orders.payment(row.orderId)}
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
    installment: oneOrder ? "lead" : "name",
    contract: "code",
    dueDate: "date",
    order: "code",
    batch: "status",
  });
}
