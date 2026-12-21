"use client";

import { useState } from "react";
import { FolderOpen, Layers } from "lucide-react";

import {
  DESIGN_SNAPSHOT_PERMISSIONS,
  PRODUCTION_DISPATCH_PERMISSIONS,
  PRODUCTION_DOSSIER_LABELS,
  PRODUCTION_LABELS,
} from "@/constants";
import { PRODUCTION_PLATE_LABELS } from "@/constants/labels-plate-set";
import { usePermissionChecker } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

import { productionOrderTotals } from "@/features/production-order/selectors";

import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { CELL, EMPTY_CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { DesignCell } from "../DesignCell";
import { LinePlateChip } from "../plate/LinePlateChip";
import { DossierDialog } from "./DossierDialog";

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
  // Hồ sơ gửi nhà in (FE-02 §B11) — cần `production-dispatch:READ` (Điều phối, Quản lý KD, Quản trị).
  const canDossier = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const [dossierLine, setDossierLine] = useState<{ id: string; sku: string } | null>(null);
  const columns: ColumnDef<ProductionOrderLine>[] = [
    {
      key: "sku",
      header: C.sku,
      cell: (row) => (
        <>
          <span className={`${CELL.code} block`}>{row.sku}</span>
          <LinePrintFacts print={row.print} />
        </>
      ),
    },
    ...(showDesign && customerId
      ? [
          {
            key: "design",
            header: L.lineDesign,
            cell: (row: ProductionOrderLine) => (
              <DesignCell
                sku={row.sku}
                designSnapshotId={row.designSnapshotId}
                customerId={customerId}
              />
            ),
          },
        ]
      : []),
    {
      key: "plate",
      header: PRODUCTION_PLATE_LABELS.column,
      cell: (row: ProductionOrderLine) => <LinePlateChip line={row} />,
    },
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
    ...(canDossier
      ? [
          {
            key: "actions",
            header: C.actions,
            cell: (row: ProductionOrderLine) => (
              <RowActionsMenu
                label={`${C.actions} — ${row.sku}`}
                actions={[
                  {
                    label: PRODUCTION_DOSSIER_LABELS.open,
                    icon: FolderOpen,
                    onSelect: () => setDossierLine({ id: row.id, sku: row.sku }),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];
  return (
    <DetailSection title={`${L.lines} (${order.lines.length})`} icon={Layers} bare>
      <DataTable
        columns={columns}
        data={order.lines}
        rowKey={(row) => row.id}
        caption={`${C.cartons}: ${num(totals.cartons)} · ${C.totalUnits}: ${num(totals.totalUnits)} · ${C.received}: ${num(totals.receivedCartons)}`}
      />
      <DossierDialog orderId={order.id} line={dossierLine} onClose={() => setDossierLine(null)} />
    </DetailSection>
  );
}
