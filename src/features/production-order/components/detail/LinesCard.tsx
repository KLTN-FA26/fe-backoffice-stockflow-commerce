"use client";

import { Image as ImageIcon, Layers } from "lucide-react";

import { DESIGN_SNAPSHOT_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

import { productionOrderTotals } from "@/features/production-order/selectors";

import { DesignSnapshotPreview } from "@/components/backoffice/DesignSnapshotPreview";
import { CELL, EMPTY_CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrder, ProductionOrderLine } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.detail;
const C = L.lineColumns;
const num = formatNumber;

const count = (
  key: string,
  header: string,
  value: (row: ProductionOrderLine) => number,
  strong = false,
): ColumnDef<ProductionOrderLine> => ({
  key,
  header,
  align: "right",
  cell: (row) => (
    <span className={`${CELL.number} ${strong ? "font-semibold" : ""}`}>{num(value(row))}</span>
  ),
});

/** Ảnh thiết kế khách đã xác nhận — chỉ tải khi bấm mở (link ký ngắn hạn, không gọi trước cho mọi dòng). */
function DesignCell({ line, customerId }: { line: ProductionOrderLine; customerId: string }) {
  if (!line.designSnapshotId)
    return <span className="text-ink-tertiary text-xs">{L.designNone}</span>;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={L.viewDesign(line.sku)}>
          <ImageIcon className="text-dot-info size-3.5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <DesignSnapshotPreview
          snapshotId={line.designSnapshotId}
          customerId={customerId}
          name={line.sku}
        />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Dòng sản xuất (docs 17 §4.3): SKU riêng của khách, ảnh thiết kế đã xác nhận (cần `design-snapshots:READ`), số thùng,
 * cái / thùng, tổng cái, yêu cầu đóng gói / dán nhãn, đã nhập và còn thiếu (§4.3 bước 11 — nhập theo số thùng).
 * `bare`: bảng đã tự có khung — không bọc thêm card (backoffice-erp-ui B14).
 */
export function LinesCard({ order }: { order: ProductionOrder }) {
  const can = usePermissionChecker();
  const customerId = order.customerId;
  const showDesign = can(DESIGN_SNAPSHOT_PERMISSIONS.read) && Boolean(customerId);
  const totals = productionOrderTotals(order);
  const columns: ColumnDef<ProductionOrderLine>[] = [
    { key: "sku", header: C.sku, cell: (row) => <span className={CELL.code}>{row.sku}</span> },
    ...(showDesign && customerId
      ? [
          {
            key: "design",
            header: L.lineDesign,
            cell: (row: ProductionOrderLine) => <DesignCell line={row} customerId={customerId} />,
          },
        ]
      : []),
    count("cartons", C.cartons, (row) => row.cartons),
    count("upc", C.unitsPerCarton, (row) => row.unitsPerCarton),
    count("units", C.totalUnits, (row) => row.totalUnits),
    {
      key: "packing",
      header: C.packing,
      cell: (row) => (
        <span className={`${CELL.text} whitespace-pre-line`}>
          {row.packingRequirements || EMPTY_CELL}
        </span>
      ),
    },
    count("received", C.received, (row) => row.receivedCartons),
    count(
      "remaining",
      L.lineRemaining,
      (row) => Math.max(0, row.cartons - row.receivedCartons),
      true,
    ),
  ];
  return (
    <DetailSection title={`${L.lines} (${order.lines.length})`} icon={Layers} bare>
      <DataTable
        columns={columns}
        data={order.lines}
        rowKey={(row) => row.id}
        caption={`${C.cartons}: ${num(totals.cartons)} · ${C.totalUnits}: ${num(totals.totalUnits)} · ${C.received}: ${num(totals.receivedCartons)}`}
      />
    </DetailSection>
  );
}
