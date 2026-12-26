"use client";

import { PRICING_REQUEST_DETAIL_LABELS as D } from "@/constants/labels-pricing-request";
import { formatDate, formatDecimal, formatNumber } from "@/lib/format";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL, EMPTY_CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PricingRequest } from "../../types";

type Batch = PricingRequest["batches"][number] & { date: string | null };

const right = (key: string, header: string, value: (batch: Batch) => string): ColumnDef<Batch> => ({
  key,
  header,
  align: "right",
  cell: (batch) => <span className={CELL.number}>{value(batch)}</span>,
});

const COLUMNS: ColumnDef<Batch>[] = [
  {
    key: "batchNo",
    header: D.col.batchNo,
    cell: (batch) => <span className={CELL.name}>{D.col.batch(batch.batchNo)}</span>,
  },
  {
    key: "date",
    header: D.col.date,
    cell: (batch) => (
      <span className={CELL.date}>{batch.date ? formatDate(batch.date) : EMPTY_CELL}</span>
    ),
  },
  right("cartons", D.col.cartons, (batch) => formatNumber(batch.cartons)),
  right("volume", D.col.volume, (batch) =>
    batch.volumeM3 == null ? EMPTY_CELL : formatDecimal(batch.volumeM3, 3),
  ),
  right("weight", D.col.weight, (batch) =>
    batch.weightKg == null ? EMPTY_CELL : formatDecimal(batch.weightKg, 2),
  ),
];

/**
 * Đợt giao (HOP-DONG-API §2.2 `batches`, `deliveryDates`): ngày, số thùng, thể tích, khối lượng — cái Điều phối đọc để
 * xác nhận đáp ứng lịch giao. Giao một lần thì ngày và tổng hàng đã ở khung hồ sơ, không có bảng một dòng.
 */
export function PricingRequestBatches({ request }: { request: PricingRequest }) {
  if (request.batches.length <= 1) return null;
  const data: Batch[] = request.batches.map((batch, index) => ({
    ...batch,
    date: request.deliveryDates[index] ?? null,
  }));
  return (
    <DetailSection title={D.batchesCount(data.length)} bare>
      <DataTable
        data={data}
        columns={COLUMNS.filter((column) => column.key !== "date" || data.some((b) => b.date))}
        rowKey={(batch) => String(batch.batchNo)}
        dense
      />
    </DetailSection>
  );
}
