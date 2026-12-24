"use client";

import { Eye } from "lucide-react";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_COLUMNS as C } from "@/constants";
import { formatNumber } from "@/lib/format";

import {
  productionOrderTotals,
  receivingWarehouseCode,
  workshopLabelOf,
} from "@/features/production-order/selectors";

import { CELL, dateCell, EMPTY_CELL, ToneDot } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { ProductionKindTag, ProductionStatusDot, shortId } from "../parts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.order;

/** Key cột theo thứ tự hiển thị + cột thao tác — nguồn cho ẩn hiện cột (data-table-mode-a §4.2). */
export const PRODUCTION_ORDER_COLUMN_KEYS = [
  C.CODE,
  C.WORKSHOP,
  C.WAREHOUSE,
  C.NEED_BY,
  C.EXPECTED,
  C.CARTONS,
  C.SAMPLE,
  C.STATUS,
  "actions",
] as const;
export type ProductionOrderColumn = (typeof PRODUCTION_ORDER_COLUMN_KEYS)[number];
/** Mã (link chi tiết) và thao tác luôn hiện. */
export const LOCKED_PRODUCTION_ORDER_COLUMNS: readonly ProductionOrderColumn[] = [
  C.CODE,
  "actions",
];
/** "Duyệt mẫu" is off by default (the column menu turns it on; the order shows it): the list fits 1440 px. */
export const DEFAULT_PRODUCTION_ORDER_COLUMNS: readonly ProductionOrderColumn[] =
  PRODUCTION_ORDER_COLUMN_KEYS.filter((key) => key !== C.SAMPLE);
export const PRODUCTION_ORDER_COLUMN_LABELS: Record<ProductionOrderColumn, string> = {
  ...L.column,
  actions: L.actions,
};

/** Cột "Thao tác": mọi thao tác của dòng gom vào nút "⋯" (backoffice-erp-ui A6). */
export const productionOrderActionsColumn = (onOpen: (row: ProductionOrder) => void) =>
  rowActionsColumn<ProductionOrder>((row) => ({
    label: L.rowActions(row.code),
    actions: [{ label: L.viewDetail, icon: Eye, onSelect: () => onOpen(row) }],
  }));

const col = L.column;

/** Cột danh sách Đơn sản xuất: mã, xưởng, kho nhận, ngày cần hàng, ngày dự kiến, thùng đã nhập, cờ mẫu, trạng thái. */
export const PRODUCTION_ORDER_LIST_COLUMNS: ColumnDef<ProductionOrder>[] = [
  {
    key: C.CODE,
    header: col.code,
    cell: (row) => (
      <span className="flex items-center gap-2">
        <span className={CELL.code}>{row.code}</span>
        <ProductionKindTag kind={row.kind} />
      </span>
    ),
  },
  {
    key: C.WORKSHOP,
    header: col.workshop,
    // Cut with its tooltip: a long name never widens the list
    cell: (row) =>
      row.workshopName ? (
        <span
          title={workshopLabelOf(row) ?? undefined}
          className={`${CELL.name} block max-w-48 truncate`}
        >
          {row.workshopName}
        </span>
      ) : (
        <span className={CELL.empty}>{EMPTY_CELL}</span>
      ),
  },
  {
    key: C.WAREHOUSE,
    header: col.warehouse,
    cell: (row) => (
      <span className={CELL.ref} title={row.receivingWarehouseName ?? undefined}>
        {receivingWarehouseCode(row) ?? shortId(row.receivingWarehouseId)}
      </span>
    ),
  },
  dateCell<ProductionOrder>(C.NEED_BY, col.needBy, (row) => row.needByDate),
  dateCell<ProductionOrder>(C.EXPECTED, col.expected, (row) => row.expectedCompletionDate),
  {
    key: C.CARTONS,
    header: col.cartons,
    align: "right",
    cell: (row) => {
      const totals = productionOrderTotals(row);
      return (
        <span className={CELL.number}>
          {formatNumber(totals.receivedCartons)} / {formatNumber(totals.cartons)}
        </span>
      );
    },
  },
  {
    key: C.SAMPLE,
    header: col.sample,
    cell: (row) =>
      row.sampleApprovalRequired ? (
        <ToneDot tone="info" label={L.sampleRequired} />
      ) : (
        <span className={CELL.text}>{L.sampleNotRequired}</span>
      ),
  },
  {
    key: C.STATUS,
    header: col.status,
    cell: (row) => <ProductionStatusDot status={row.status} />,
    // Không xuống dòng: nhãn trạng thái dài không bị cắt; cột ghim phải là "Thao tác"
    className: "whitespace-nowrap",
  },
];
