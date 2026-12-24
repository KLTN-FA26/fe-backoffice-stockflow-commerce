"use client";

import { Eye, FileText, Undo2 } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIPT_STATUS_BY_API, RETURN_ROUTES } from "@/constants/returns";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { HeaderMultiOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { CELL } from "@/components/shared/column-helpers";

import { CodeLink, ReturnReceiptStatusDot, TextLink, When } from "./primitives";

import type { ReturnReceiptApiStatus } from "@/constants/returns";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { ReturnReceiptRow } from "../types";

const L = RETURN_RECEIPT_LABELS;
const C = L.columns;

export const RETURN_RECEIPT_LIST_COLUMNS = [
  "number",
  "status",
  "source",
  "order",
  "cartons",
  "receivedAt",
  "closedAt",
  "actions",
] as const;
export type ReturnReceiptListColumn = (typeof RETURN_RECEIPT_LIST_COLUMNS)[number];
/** Số phiếu (link chi tiết) và cột thao tác — luôn hiện (data-table-mode-a §4.2). */
export const RETURN_RECEIPT_LOCKED: readonly ReturnReceiptListColumn[] = ["number", "actions"];
export const RETURN_RECEIPT_COLUMN_LABELS: Record<ReturnReceiptListColumn, string> = C;

/** Phiếu hàng hoàn chỉ đi DRAFT → CLOSED / CANCELLED (docs 03 §4.2) — lọc theo các trạng thái khác luôn rỗng. */
export const RETURN_RECEIPT_FILTER_STATUSES = [
  "DRAFT",
  "CLOSED",
  "CANCELLED",
] as const satisfies readonly ReturnReceiptApiStatus[];
export type ReturnReceiptFilterStatus = (typeof RETURN_RECEIPT_FILTER_STATUSES)[number];
export const RETURN_RECEIPT_STATUS_OPTIONS = RETURN_RECEIPT_FILTER_STATUSES.map((value) => ({
  value,
  label: STATUS_LABEL_VI[RETURN_RECEIPT_STATUS_BY_API[value]] ?? value,
}));

function rowActions(row: ReturnReceiptRow): RowAction[] {
  const R = L.rowActions;
  return [
    { label: R.detail, icon: Eye, href: RETURN_ROUTES.receipts.detail(row.id) },
    ...(row.returnRequestId
      ? [{ label: R.rma, icon: Undo2, href: RETURN_ROUTES.detail(row.returnRequestId) }]
      : []),
    ...(row.orderId
      ? [{ label: R.order, icon: FileText, href: ADMIN_ROUTES.orders.detail(row.orderId) }]
      : []),
  ];
}

/** Phiếu nhập hàng hoàn: số phiếu, nguồn (RMA / lô giao hoàn về), đơn, số thùng, mốc thời gian, trạng thái, thao tác. */
export const RETURN_RECEIPT_COLUMNS: (ColumnDef<ReturnReceiptRow> & {
  key: ReturnReceiptListColumn;
})[] = [
  {
    key: "number",
    header: C.number,
    cell: (row) => <CodeLink href={RETURN_ROUTES.receipts.detail(row.id)}>{row.number}</CodeLink>,
  },
  {
    key: "status",
    header: C.status,
    cell: (row) => <ReturnReceiptStatusDot status={row.status} />,
  },
  {
    key: "source",
    header: C.source,
    cell: (row) =>
      row.returnRequestId ? (
        <TextLink href={RETURN_ROUTES.detail(row.returnRequestId)}>{L.source.rmaShort}</TextLink>
      ) : (
        <span className="text-ink-secondary">{L.createDialog.sourceShipment}</span>
      ),
  },
  {
    key: "order",
    header: C.order,
    cell: (row) =>
      row.orderId ? (
        <TextLink href={ADMIN_ROUTES.orders.detail(row.orderId)}>{L.viewOrder}</TextLink>
      ) : null,
  },
  {
    key: "cartons",
    header: C.cartons,
    align: "right",
    cell: (row) => <span className={CELL.number}>{row.cartonCount}</span>,
  },
  { key: "receivedAt", header: C.receivedAt, cell: (row) => <When iso={row.receivedAt} /> },
  { key: "closedAt", header: C.closedAt, cell: (row) => <When iso={row.closedAt} /> },
  // Một nút "⋯" (backoffice-erp-ui A6); xác nhận / huỷ phiếu làm ở trang chi tiết
  {
    ...rowActionsColumn<ReturnReceiptRow>((row) => ({
      label: L.rowActions.menu(row.number),
      actions: rowActions(row),
    })),
    key: "actions",
  },
];

/**
 * Cột đang hiện + lọc trạng thái trên header (BE `status`, chọn nhiều). `status` null → không có nút lọc (tab "Đang
 * nhận" đã cố định trạng thái Nháp).
 */
export function returnReceiptColumns(
  visible: readonly ReturnReceiptListColumn[],
  status: {
    values: readonly ReturnReceiptFilterStatus[];
    onChange: (next: readonly ReturnReceiptFilterStatus[]) => void;
  } | null,
): ColumnDef<ReturnReceiptRow>[] {
  const columns = RETURN_RECEIPT_COLUMNS.filter((c) => visible.includes(c.key));
  if (!status) return columns;
  const { values, onChange } = status;
  return withHeaderFilters(columns, {
    status: (
      <HeaderMultiOptionFilter
        label={L.statusFilter.toLocaleLowerCase("vi")}
        values={values}
        options={RETURN_RECEIPT_STATUS_OPTIONS}
        onToggle={(value) => {
          const picked = RETURN_RECEIPT_FILTER_STATUSES.find((s) => s === value);
          if (!picked) return;
          onChange(
            values.includes(picked) ? values.filter((s) => s !== picked) : [...values, picked],
          );
        }}
        onClear={() => onChange([])}
        searchPlaceholder={L.statusSearch}
        emptyLabel={L.statusEmpty}
      />
    ),
  });
}
