"use client";

import { Map as MapIcon, MapPin } from "lucide-react";

import {
  ADMIN_ROUTES,
  UI_LABELS,
  WAREHOUSE_COLUMNS as C,
  WAREHOUSE_STATUS,
  WAREHOUSE_STATUS_LABELS,
} from "@/constants";
import { formatNumber } from "@/lib/format";

import { CELL, codeCell, ToneDot, textCell } from "@/components/shared/column-helpers";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { Badge } from "@/components/ui/badge";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { Warehouse } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;

/** "60 × 40 m" — khung bản đồ theo đơn vị của kho (chỉ mét, BR-13). */
export const formatMapSize = (row: Pick<Warehouse, "mapWidth" | "mapHeight">) =>
  `${formatNumber(row.mapWidth)} × ${formatNumber(row.mapHeight)} m`;

/** Kho chưa có toạ độ (gộp địa chỉ kho 05/12) — địa chỉ chưa đặt trên Goong, đặt một lần. */
export const hasNoPoint = (row: Pick<Warehouse, "latitude" | "longitude">) =>
  row.latitude == null || row.longitude == null;

/**
 * Cột danh mục kho; nút "Mở bản đồ" chỉ khi được xem bản đồ (`warehouse-locations:READ`). Kho không được gán có nhãn
 * "Không được gán" (spec 2026-11-22 §5.3) — vẫn mở được bản đồ, vì bản đồ không giới hạn theo kho được gán (06).
 * Kho chưa có toạ độ ghi "Chưa có toạ độ"; "Đặt địa chỉ" chỉ hiện khi đó và khi có `onSetAddress`
 * (`warehouse-warehouses:UPDATE` — UI-only, Backend phải re-check).
 */
export function buildWarehouseColumns({
  canOpenMap,
  isAssigned = () => true,
  onSetAddress,
}: {
  canOpenMap: boolean;
  isAssigned?: (prefix: string) => boolean;
  onSetAddress?: (row: Warehouse) => void;
}) {
  const col = L.column;
  const columns: ColumnDef<Warehouse>[] = [
    codeCell<Warehouse>(C.PREFIX, col.prefix, (row) => row.prefix),
    {
      key: C.NAME,
      header: col.name,
      cell: (row) => (
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-ink-primary truncate">{row.name}</span>
          {!isAssigned(row.prefix) && (
            <Badge variant="outline" className="shrink-0">
              {L.workspace.notAssignedBadge}
            </Badge>
          )}
        </span>
      ),
    },
    {
      ...textCell<Warehouse>(C.ADDRESS, col.address, (row) => row.address),
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-ink-secondary truncate">{row.address}</span>
          {hasNoPoint(row) && <span className="text-warning-ink text-xs">{L.noPoint}</span>}
        </span>
      ),
    },
    {
      key: C.MAP_SIZE,
      header: col.mapSize,
      align: "right",
      cell: (row) => <span className={CELL.number}>{formatMapSize(row)}</span>,
    },
    {
      key: C.STATUS,
      header: col.status,
      cell: (row) => (
        <ToneDot
          tone={row.status === WAREHOUSE_STATUS.ACTIVE ? "positive" : "muted"}
          label={WAREHOUSE_STATUS_LABELS[row.status]}
        />
      ),
    },
    {
      key: C.ACTIONS,
      header: col.actions,
      align: "right",
      className: "w-20",
      cell: (row) => {
        const actions: RowAction[] = [];
        if (canOpenMap)
          actions.push({
            label: L.openMap,
            icon: MapIcon,
            href: ADMIN_ROUTES.warehouseMap.of(row.prefix),
          });
        if (onSetAddress && hasNoPoint(row))
          actions.push({ label: L.setAddress, icon: MapPin, onSelect: () => onSetAddress(row) });
        return actions.length > 0 ? (
          <RowActionsMenu label={`Thao tác — ${row.prefix}`} actions={actions} />
        ) : null;
      },
    },
  ];
  return canOpenMap || onSetAddress
    ? columns
    : columns.filter((column) => column.key !== C.ACTIONS);
}
