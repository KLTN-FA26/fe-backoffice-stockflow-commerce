"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import { lackingTotals } from "@/features/production-order/schedule-selectors";

import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import { DesignThumb } from "../DesignCell";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { SalesOrderLines } from "@/features/production-order/types";
import type { BatchLineBreakdown } from "@/features/production-order/schedule-selectors";

const L = PRODUCTION_LABELS.drawUp;
const D = PRODUCTION_LABELS.detail;

const count = (key: keyof BatchLineBreakdown, header: string): ColumnDef<BatchLineBreakdown> => ({
  key,
  header,
  align: "right",
  cell: (row) => <span className={CELL.number}>{formatNumber(Number(row[key] ?? 0))}</span>,
});

export type OrderLineOf = (orderLineId: string) => SalesOrderLines["lines"][number] | undefined;

/**
 * Dòng của đợt còn thiếu: SKU, ảnh + tên thiết kế sẽ in, cần / đã giữ ở kho xuất / đang sản xuất / còn thiếu, SL mỗi
 * thùng và số sản phẩm còn thiếu (docs 17 §4.3 bước 6). `withCoverage` false (không đọc được lịch giao) → không có cột
 * cần / đã giữ / đang SX — không bịa số. `lineOf` vắng (không đọc được đơn bán) → không có cột ảnh / thiết kế / sản phẩm.
 */
export function BatchLinesTable({
  rows,
  withCoverage,
  lineOf,
  previewCustomerId,
  onRefreshPreview,
}: {
  rows: BatchLineBreakdown[];
  withCoverage: boolean;
  lineOf?: OrderLineOf;
  /** Khách của đơn — chỉ truyền khi được xem ảnh snapshot (`design-snapshots:READ`). */
  previewCustomerId: string | null;
  /** Link ảnh ký hết hạn → tải lại dòng đơn bán. */
  onRefreshPreview?: () => void;
}) {
  const perCarton = (row: BatchLineBreakdown) => lineOf?.(row.orderLineId)?.unitsPerCarton;
  const columns: ColumnDef<BatchLineBreakdown>[] = [
    {
      key: "sku",
      header: L.lineSku,
      cell: (row) => <span className={CELL.code}>{row.sku}</span>,
    },
    ...(lineOf
      ? [
          {
            key: "image",
            header: D.lineImage,
            className: "w-24",
            cell: (row: BatchLineBreakdown) => {
              const line = lineOf(row.orderLineId);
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
            header: D.lineDesign,
            cell: (row: BatchLineBreakdown) => {
              const name = lineOf(row.orderLineId)?.designName;
              return name ? (
                <span className="text-ink-primary block max-w-72 whitespace-normal">{name}</span>
              ) : (
                <span className="text-ink-tertiary text-xs">{D.designNone}</span>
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
    ...(lineOf
      ? [
          {
            key: "perCarton",
            header: L.linePerCarton,
            align: "right" as const,
            cell: (row: BatchLineBreakdown) => {
              const per = perCarton(row);
              return <span className={CELL.number}>{per == null ? "—" : formatNumber(per)}</span>;
            },
          },
          {
            key: "lackingUnits",
            header: L.lineLackingUnits,
            align: "right" as const,
            cell: (row: BatchLineBreakdown) => {
              const per = perCarton(row);
              return (
                <span className={CELL.number}>
                  {per == null ? "—" : formatNumber(row.lacking * per)}
                </span>
              );
            },
          },
        ]
      : []),
  ];
  const totals = lackingTotals(rows, (id) => lineOf?.(id)?.unitsPerCarton);
  return (
    <DataTable
      columns={columns}
      data={rows}
      rowKey={(row) => row.orderLineId}
      caption={L.linesTotal(
        formatNumber(totals.cartons),
        lineOf && totals.units !== null ? formatNumber(totals.units) : null,
      )}
    />
  );
}
