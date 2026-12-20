"use client";

import { Eye } from "lucide-react";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_COLUMNS as C } from "@/constants";
import { formatNumber } from "@/lib/format";

import {
  producerLabelOf,
  productionOrderTotals,
  receivingWarehouseCode,
} from "@/features/production-order/selectors";

import { CELL, codeCell, dateCell, EMPTY_CELL, ToneDot } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { producerLabel, ProductionStatusDot, shortId } from "../parts";

import type { ProducerRef } from "@/lib/references/producer-options";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.order;

/** Key cột theo thứ tự hiển thị + cột thao tác — nguồn cho ẩn hiện cột (data-table-mode-a §4.2). */
export const PRODUCTION_ORDER_COLUMN_KEYS = [
  C.CODE,
  C.PRODUCER,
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

/**
 * Cột danh sách Đơn sản xuất: mã, đơn vị, kho nhận, ngày cần hàng, ngày dự kiến, thùng đã nhập, cờ mẫu, trạng thái. Cột
 * đơn vị chỉ có khi người xem được biết đơn vị sản xuất (`production-dispatch:READ`, §C-G G-2).
 */
export function buildProductionOrderColumns(
  producerOf: (id: string) => ProducerRef | undefined,
  showProducer = true,
): ColumnDef<ProductionOrder>[] {
  const col = L.column;
  // #286: "Mã · Tên" BE kèm trên dòng; BE cũ → tra danh mục đơn vị (nếu đọc được). Cut with its tooltip: a long name
  // never widens the list.
  const producerText = (row: ProductionOrder) =>
    producerLabelOf(row) ??
    (row.producerId ? producerLabel(producerOf(row.producerId), row.producerId) : EMPTY_CELL);
  const producer: ColumnDef<ProductionOrder> = {
    key: C.PRODUCER,
    header: col.producer,
    cell: (row) => {
      const text = producerText(row);
      if (text === EMPTY_CELL) return <span className={CELL.empty}>{EMPTY_CELL}</span>;
      return (
        <span title={text} className={`${CELL.name} block max-w-48 truncate`}>
          {text}
        </span>
      );
    },
  };
  return [
    codeCell<ProductionOrder>(C.CODE, col.code, (row) => row.code),
    ...(showProducer ? [producer] : []),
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
      // Không xuống dòng: nhãn trạng thái dài ("Đã gửi đơn vị sản xuất") không bị cắt; cột ghim phải là "Thao tác"
      className: "whitespace-nowrap",
    },
  ];
}
