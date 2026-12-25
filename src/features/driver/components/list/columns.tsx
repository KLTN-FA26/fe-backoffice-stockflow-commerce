"use client";

import { DRIVER_COLUMNS as C, DRIVER_STATUS_LABELS, UI_LABELS } from "@/constants";

import { driverDisplayName, driverFlags, driverWarehouseLabel } from "@/features/driver/selectors";

import { CELL, dateCell, EmptyCell, StackText, ToneDot } from "@/components/shared/column-helpers";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";

import { DriverFlag, DriverRowActions } from "./cells";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { DriverActions } from "@/features/driver/lifecycle";
import type { Driver } from "@/features/driver/types";
import { formatPhone } from "@/lib/format";

const L = UI_LABELS.driver;

export interface DriverColumnHandlers {
  actionsOf: (row: Driver) => DriverActions;
  onEdit: (row: Driver) => void;
  onTransfer: (row: Driver) => void;
  onStatus: (row: Driver, target: Driver["status"]) => void;
  onHistory: (row: Driver) => void;
}

export interface DriverHeaderFilters {
  warehouseId: string | null;
  licenseClass: string | null;
  warehouses: readonly HeaderFilterOption[];
  licenseClasses: readonly HeaderFilterOption[];
  onWarehouse: (value: string | null) => void;
  onLicenseClass: (value: string | null) => void;
}

const TONE = { ACTIVE: "positive", INACTIVE: "muted" } as const satisfies Record<
  Driver["status"],
  "positive" | "muted"
>;

/** Cột bảng tài xế; lọc kho và hạng bằng trên header (BE nhận MỘT giá trị mỗi tham số). */
export function buildDriverColumns(
  h: DriverColumnHandlers,
  f: DriverHeaderFilters,
): ColumnDef<Driver>[] {
  const col = L.column;
  const columns: ColumnDef<Driver>[] = [
    {
      key: C.NAME,
      header: col.name,
      className: "min-w-48",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <StackText main={driverDisplayName(row)} sub={row.username} />
          <DriverFlag
            show={driverFlags(row).userInactive}
            label={L.userInactive}
            hint={L.userInactiveHint}
          />
        </div>
      ),
    },
    {
      key: C.STATUS,
      header: col.status,
      cell: (row) => <ToneDot tone={TONE[row.status]} label={DRIVER_STATUS_LABELS[row.status]} />,
    },
    {
      key: C.WAREHOUSE,
      header: col.warehouse,
      className: "min-w-40",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className={CELL.text}>{driverWarehouseLabel(row)}</span>
          <DriverFlag show={driverFlags(row).mismatch} label={L.mismatch} hint={L.mismatchHint} />
        </div>
      ),
    },
    {
      key: C.LICENSE_CLASS,
      header: col.licenseClass,
      cell: (row) => <span className={CELL.ref}>{row.licenseClass}</span>,
    },
    {
      key: C.PHONE,
      header: col.phone,
      cell: (row) => <span className={`${CELL.ref} tabular-nums`}>{formatPhone(row.phone)}</span>,
    },
    {
      key: C.NOTE,
      header: col.note,
      className: "max-w-64",
      cell: (row) =>
        row.note ? <span className={`${CELL.text} truncate`}>{row.note}</span> : <EmptyCell />,
    },
    dateCell<Driver>(C.UPDATED_AT, col.updatedAt, (row) => row.lastModifiedAt ?? row.createdAt, {
      withTime: true,
    }),
    {
      key: C.ACTIONS,
      header: col.actions,
      align: "right",
      className: "w-20",
      cell: (row) => <DriverRowActions row={row} h={h} />,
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
    [C.LICENSE_CLASS]: (
      <HeaderOptionFilter
        label={col.licenseClass}
        value={f.licenseClass}
        options={f.licenseClasses}
        onChange={f.onLicenseClass}
        searchPlaceholder={L.filter.licenseSearch}
        emptyLabel={L.filter.empty}
      />
    ),
  });
}
