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

import { isTerminal } from "@/features/production-order/lifecycle";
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
 * Dòng sản xuất (docs 17 §4.3): SKU riêng của khách, ảnh thiết kế đã xác nhận (cần `design-snapshots:READ`), cái / thùng,
 * tổng cái, yêu cầu đóng gói / dán nhãn, và bốn số thùng của BE (§4.3 bước 11): đặt, chờ kho đếm, đã nhập, còn phải làm.
 * `bare`: bảng đã tự có khung — không bọc thêm card (backoffice-erp-ui B14).
 */
export function LinesCard({ order }: { order: ProductionOrder }) {
  const can = usePermissionChecker();
  const customerId = order.customerId;
  const showDesign = can(DESIGN_SNAPSHOT_PERMISSIONS.read) && Boolean(customerId);
  const totals = productionOrderTotals(order);
  // Hồ sơ in (FE-02 §B11) — cần `production-dispatch:READ` (Điều phối, Quản lý KD, Quản trị).
  const canDossier = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const [dossierLine, setDossierLine] = useState<{ id: string; sku: string } | null>(null);
  const columns: ColumnDef<ProductionOrderLine>[] = [
    {
      key: "sku",
      header: C.sku,
      cell: (row) => (
        <>
          <span className={`${CELL.sku} block`}>{row.sku}</span>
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
      cell: (row: ProductionOrderLine) => (
        <LinePlateChip line={row} printed={isTerminal(order.status)} />
      ),
    },
    {
      key: "units",
      header: C.totalUnits,
      align: "right",
      cell: (row) => (
        <>
          <span className={`${CELL.number} block`}>{num(row.totalUnits)}</span>
          <span className={`${CELL.sub} block`}>{L.perCarton(num(row.unitsPerCarton))}</span>
        </>
      ),
    },
    // Chỉ có cột khi có dòng ghi yêu cầu: cột trống đẩy số chờ đếm / đã nhập / còn phải làm ra ngoài màn hình
    ...(order.lines.some((row) => row.packingRequirements)
      ? [
          {
            key: "packing",
            header: C.packing,
            cell: (row: ProductionOrderLine) => (
              <span className={`${CELL.text} whitespace-pre-line`}>
                {row.packingRequirements || EMPTY_CELL}
              </span>
            ),
          },
        ]
      : []),
    count("cartons", C.cartons, (row) => row.cartons),
    count("awaiting", C.awaiting, (row) => row.awaitingReceiptCartons),
    count("received", C.received, (row) => row.receivedCartons),
    count("remaining", C.remaining, (row) => row.remainingCartons, true),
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
        caption={[
          `${C.totalUnits}: ${num(totals.totalUnits)}`,
          `${C.cartons}: ${num(totals.cartons)}`,
          `${C.awaiting}: ${num(totals.awaitingReceiptCartons)}`,
          `${C.received}: ${num(totals.receivedCartons)}`,
          `${C.remaining}: ${num(totals.remainingCartons)}`,
        ].join(" · ")}
      />
      <DossierDialog orderId={order.id} line={dossierLine} onClose={() => setDossierLine(null)} />
    </DetailSection>
  );
}
