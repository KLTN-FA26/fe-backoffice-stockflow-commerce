"use client";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_COLUMNS as C } from "@/constants";
import { formatNumber } from "@/lib/format";

import {
  producerLabelOf,
  productionOrderTotals,
  receivingWarehouseCode,
} from "@/features/production-order/selectors";

import {
  CELL,
  codeCell,
  dateCell,
  EMPTY_CELL,
  textCell,
  ToneDot,
} from "@/components/shared/column-helpers";

import { producerLabel, ProductionStatusDot, shortId } from "../parts";

import type { ProducerRef } from "@/lib/references/producer-options";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.order;

/**
 * Cột danh sách Đơn sản xuất: mã, đơn vị, kho nhận, ngày cần hàng, ngày dự kiến, thùng đã nhập, cờ mẫu, trạng thái. Cột
 * đơn vị chỉ có khi người xem được biết đơn vị sản xuất (`production-dispatch:READ`, §C-G G-2).
 */
export function buildProductionOrderColumns(
  producerOf: (id: string) => ProducerRef | undefined,
  showProducer = true,
): ColumnDef<ProductionOrder>[] {
  const col = L.column;
  const producer = textCell<ProductionOrder>(
    C.PRODUCER,
    col.producer,
    // #286: "Mã · Tên" BE kèm trên dòng; BE cũ → tra danh mục đơn vị (nếu đọc được)
    (row) =>
      producerLabelOf(row) ??
      (row.producerId ? producerLabel(producerOf(row.producerId), row.producerId) : EMPTY_CELL),
    { color: "primary" },
  );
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
      // Ghim phải + không xuống dòng: bảng rộng hơn màn hình vẫn thấy đủ nhãn trạng thái ("Đang sản xuất"), không bị cắt
      sticky: "right",
      className: "whitespace-nowrap",
    },
  ];
}
