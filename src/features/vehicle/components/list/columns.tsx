"use client";

import { ArrowRightLeft, History, Pencil, Power } from "lucide-react";

import {
  UI_LABELS,
  VEHICLE_COLUMNS as C,
  VEHICLE_STATUS,
  VEHICLE_STATUS_LABELS,
} from "@/constants";

import {
  CELL,
  codeCell,
  dateCell,
  EmptyCell,
  textCell,
  ToneDot,
} from "@/components/shared/column-helpers";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { VehicleActions } from "@/features/vehicle/lifecycle";
import type { Vehicle } from "@/features/vehicle/types";

const L = UI_LABELS.vehicle;

export interface VehicleColumnHandlers {
  /** Có quyền cập nhật — không có thì bỏ hẳn cột thao tác trừ "Nhật ký". */
  actionsOf: (row: Vehicle) => VehicleActions;
  onEdit: (row: Vehicle) => void;
  onTransfer: (row: Vehicle) => void;
  onStatus: (row: Vehicle, target: Vehicle["status"]) => void;
  onHistory: (row: Vehicle) => void;
}

export interface VehicleHeaderFilters {
  warehouseId: string | null;
  vehicleTypeId: string | null;
  warehouses: readonly HeaderFilterOption[];
  types: readonly HeaderFilterOption[];
  onWarehouse: (value: string | null) => void;
  onVehicleType: (value: string | null) => void;
}

const TONE = {
  AVAILABLE: "positive",
  MAINTENANCE: "warning",
  INACTIVE: "muted",
} as const satisfies Record<Vehicle["status"], "positive" | "warning" | "muted">;

const STATUS_ACTION_LABEL: Record<Vehicle["status"], string> = {
  AVAILABLE: L.toAvailable,
  MAINTENANCE: L.toMaintenance,
  INACTIVE: L.toInactive,
};

const joinName = (code?: string | null, name?: string | null) =>
  [code, name].filter(Boolean).join(" · ");

/** Menu "⋯": Sửa, Chuyển kho, đổi trạng thái (Ngưng chữ đỏ, cuối), Nhật ký — theo `vehicleActions`. */
function RowActions({ row, h }: { row: Vehicle; h: VehicleColumnHandlers }) {
  const actions = h.actionsOf(row);
  return (
    <RowActionsMenu
      label={`Thao tác — ${row.plate}`}
      actions={[
        ...(actions.edit ? [{ label: L.edit, icon: Pencil, onSelect: () => h.onEdit(row) }] : []),
        ...(actions.transfer
          ? [{ label: L.transfer, icon: ArrowRightLeft, onSelect: () => h.onTransfer(row) }]
          : []),
        { label: L.history, icon: History, onSelect: () => h.onHistory(row) },
        ...actions.statusTargets.map((target) => ({
          label: STATUS_ACTION_LABEL[target],
          icon: Power,
          danger: target === VEHICLE_STATUS.INACTIVE,
          onSelect: () => h.onStatus(row, target),
        })),
      ]}
    />
  );
}

/** Cột bảng xe; lọc kho và loại xe trên header (BE nhận MỘT id mỗi tham số). */
export function buildVehicleColumns(
  h: VehicleColumnHandlers,
  f: VehicleHeaderFilters,
): ColumnDef<Vehicle>[] {
  const col = L.column;
  const columns: ColumnDef<Vehicle>[] = [
    codeCell<Vehicle>(C.PLATE, col.plate, (row) => row.plate, { onClick: h.onHistory }),
    textCell<Vehicle>(C.VEHICLE_TYPE, col.vehicleType, (row) =>
      joinName(row.vehicleTypeCode, row.vehicleTypeName),
    ),
    textCell<Vehicle>(C.WAREHOUSE, col.warehouse, (row) =>
      joinName(row.warehouseCode, row.warehouseName),
    ),
    {
      key: C.STATUS,
      header: col.status,
      cell: (row) => <ToneDot tone={TONE[row.status]} label={VEHICLE_STATUS_LABELS[row.status]} />,
    },
    {
      key: C.NOTE,
      header: col.note,
      className: "max-w-64",
      cell: (row) =>
        row.note ? <span className={`${CELL.text} truncate`}>{row.note}</span> : <EmptyCell />,
    },
    dateCell<Vehicle>(C.UPDATED_AT, col.updatedAt, (row) => row.lastModifiedAt ?? row.createdAt, {
      withTime: true,
    }),
    {
      key: C.ACTIONS,
      header: col.actions,
      align: "right",
      className: "w-20",
      cell: (row) => <RowActions row={row} h={h} />,
    },
  ];
  return withHeaderFilters(columns, {
    [C.WAREHOUSE]: (
      <HeaderOptionFilter
        label={col.warehouse}
        value={f.warehouseId}
        options={f.warehouses}
        onChange={f.onWarehouse}
        searchPlaceholder={L.filter.warehouseSearch}
        emptyLabel={L.filter.empty}
      />
    ),
    [C.VEHICLE_TYPE]: (
      <HeaderOptionFilter
        label={col.vehicleType}
        value={f.vehicleTypeId}
        options={f.types}
        onChange={f.onVehicleType}
        searchPlaceholder={L.filter.typeSearch}
        emptyLabel={L.filter.empty}
      />
    ),
  });
}
