"use client";

import { RECEIPT_COUNT_LABELS, RECEIPT_STATUS } from "@/constants";
import { formatNumber } from "@/lib/format/number";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { GoodsReceipt, ReceiptHandoverLine } from "@/features/receipt/types";

const H = RECEIPT_COUNT_LABELS.handover;

function numberColumn(
  key: string,
  header: string,
  valueOf: (line: ReceiptHandoverLine) => number,
): ColumnDef<ReceiptHandoverLine> {
  return {
    key,
    header,
    align: "right",
    cell: (line) => <span className={CELL.number}>{formatNumber(valueOf(line))}</span>,
  };
}

/**
 * Số thùng Điều phối sản xuất bàn giao so với số kho đã đếm, từng SKU — cả SKU kho không đếm được thùng nào (không có
 * trong bảng dòng nhận). "Thiếu" chỉ có nghĩa khi kho đã chốt số; phiếu nháp còn đang đếm, phiếu huỷ không nhận gì.
 */
export function HandoverTable({ receipt }: { receipt: Pick<GoodsReceipt, "handover" | "status"> }) {
  const settled =
    receipt.status !== RECEIPT_STATUS.DRAFT && receipt.status !== RECEIPT_STATUS.CANCELLED;
  const columns: ColumnDef<ReceiptHandoverLine>[] = [
    { key: "sku", header: H.sku, cell: (line) => <span className={CELL.sku}>{line.sku}</span> },
    numberColumn("handedOver", H.handedOver, (line) => line.handedOverCartons),
    numberColumn("counted", H.counted, (line) => line.countedCartons),
    ...(settled
      ? [numberColumn("short", H.short, (line) => line.handedOverCartons - line.countedCartons)]
      : []),
  ];
  return (
    <DataTable
      data={receipt.handover}
      columns={columns}
      rowKey={(line) => line.productionOrderLineId}
    />
  );
}
