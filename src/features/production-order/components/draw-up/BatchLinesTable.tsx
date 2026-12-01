"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import { DesignThumb } from "../DesignCell";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { SalesOrderLines } from "@/features/production-order/types";
import type { BatchLineBreakdown } from "@/features/production-order/schedule-selectors";

const L = PRODUCTION_LABELS.drawUp;

const count = (key: keyof BatchLineBreakdown, header: string): ColumnDef<BatchLineBreakdown> => ({
  key,
  header,
  align: "right",
  cell: (row) => <span className={CELL.number}>{formatNumber(Number(row[key] ?? 0))}</span>,
});

type DesignOf = (orderLineId: string) => SalesOrderLines["lines"][number] | undefined;

/**
 * Dòng của đợt còn thiếu: SKU, thiết kế sẽ in, cần / đã giữ ở kho xuất / Đơn sản xuất đang mở còn mang về / còn thiếu
 * (docs 17 §4.3 bước 6). `withCoverage` false (không đọc được lịch giao) → chỉ SKU và còn thiếu — không bịa số.
 * `designOf` vắng (không đọc được đơn bán) → không có cột Thiết kế.
 */
export function BatchLinesTable({
  rows,
  withCoverage,
  designOf,
  previewCustomerId,
  onRefreshPreview,
}: {
  rows: BatchLineBreakdown[];
  withCoverage: boolean;
  designOf?: DesignOf;
  /** Link ảnh ký hết hạn → tải lại dòng đơn bán. */
  onRefreshPreview?: () => void;
  /** Khách của đơn — chỉ truyền khi được xem ảnh thiết kế (`design-snapshots:READ`). */
  previewCustomerId: string | null;
}) {
  const columns: ColumnDef<BatchLineBreakdown>[] = [
    {
      key: "sku",
      header: L.lineSku,
      cell: (row) => <span className={CELL.code}>{row.sku}</span>,
    },
    ...(designOf
      ? [
          {
            key: "image",
            header: PRODUCTION_LABELS.detail.lineImage,
            className: "w-24",
            cell: (row: BatchLineBreakdown) => {
              const line = designOf(row.orderLineId);
              return (
                <DesignThumb
                  sku={row.sku}
                  designSnapshotId={line?.designSnapshotId}
                  designName={line?.designName}
                  previewUrl={line?.previewUrl}
                  customerId={previewCustomerId}
                  onRefreshPreview={onRefreshPreview}
                />
              );
            },
          },
          {
            key: "design",
            header: PRODUCTION_LABELS.detail.lineDesign,
            cell: (row: BatchLineBreakdown) => {
              const name = designOf(row.orderLineId)?.designName;
              return name ? (
                <span className="text-ink-primary block max-w-72 whitespace-normal">{name}</span>
              ) : (
                <span className="text-ink-tertiary text-xs">
                  {PRODUCTION_LABELS.detail.designNone}
                </span>
              );
            },
          },
        ]
      : []),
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
