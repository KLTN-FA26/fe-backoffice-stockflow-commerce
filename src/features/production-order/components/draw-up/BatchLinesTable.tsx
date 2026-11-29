"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { BatchLineBreakdown } from "@/features/production-order/schedule-selectors";

const L = PRODUCTION_LABELS.drawUp;

const count = (key: keyof BatchLineBreakdown, header: string): ColumnDef<BatchLineBreakdown> => ({
  key,
  header,
  align: "right",
  cell: (row) => <span className={CELL.number}>{formatNumber(Number(row[key] ?? 0))}</span>,
});

/**
 * Dòng của đợt còn thiếu: cần / đã giữ ở kho xuất / Đơn sản xuất đang mở còn mang về / còn thiếu (docs 17 §4.3 bước 6).
 * `withCoverage` false (không đọc được lịch giao) → chỉ SKU và còn thiếu — không bịa số.
 */
export function BatchLinesTable({
  rows,
  withCoverage,
}: {
  rows: BatchLineBreakdown[];
  withCoverage: boolean;
}) {
  const columns: ColumnDef<BatchLineBreakdown>[] = [
    {
      key: "sku",
      header: L.lineSku,
      cell: (row) => <span className={CELL.code}>{row.sku}</span>,
    },
    ...(withCoverage
      ? [
          count("needed", L.lineNeeded),
          count("held", L.lineHeld),
          count("arriving", L.lineArriving),
        ]
      : []),
    {
      key: "lacking",
      header: L.lineLacking,
      align: "right",
      cell: (row) => (
        <span className={`${CELL.number} font-semibold`}>{formatNumber(row.lacking)}</span>
      ),
    },
  ];
  return <DataTable columns={columns} data={rows} rowKey={(row) => row.orderLineId} />;
}
