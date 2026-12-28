"use client";

import { Pencil, Power, PowerOff } from "lucide-react";

import {
  WORKSHOP_COLUMNS as C,
  WORKSHOP_LABELS as L,
  WORKSHOP_STATUS_LABELS,
  WORKSHOP_STATUSES,
} from "@/constants";
import { formatPhone } from "@/lib/format";

import { statusChangeOf } from "@/features/workshop/lifecycle";
import { methodNamesOf } from "@/features/workshop/selectors";

import { HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import { CELL, codeCell, stackCell, StackText, ToneDot } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { progressColumns } from "./progress-columns";

import type { ReactNode } from "react";
import type { WorkshopStatus } from "@/constants";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { WorkshopRow } from "@/features/workshop/selectors";
import type { Workshop } from "@/features/workshop/types";
import type { ProgressColumnOptions } from "./progress-columns";
import type { WorkshopListState } from "./useWorkshopListState";

/** Một dòng, cắt bằng "…", đủ chữ trong tooltip. */
const Cut = ({ text }: { text: string }) => (
  <span title={text} className="block max-w-56 truncate">
    {text}
  </span>
);

export const WORKSHOP_COLUMN_KEYS = [
  C.CODE,
  C.NAME,
  C.STATUS,
  C.WAREHOUSE,
  C.OPEN_ORDERS,
  C.CARTONS,
  C.AWAITING,
  C.DONE,
  C.REMAINING,
  C.METHODS,
  C.MANAGER,
  C.LEAD_DAYS,
  C.ACTIONS,
] as const;
export type WorkshopColumn = (typeof WORKSHOP_COLUMN_KEYS)[number];
/** Mã và thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOCKED_WORKSHOP_COLUMNS: readonly WorkshopColumn[] = [C.CODE, C.ACTIONS];
export const WORKSHOP_COLUMN_LABELS: Record<WorkshopColumn, string> = L.column;

export const WORKSHOP_STATUS_OPTIONS = WORKSHOP_STATUSES.map((value) => ({
  value,
  label: WORKSHOP_STATUS_LABELS[value],
}));

const isStatus = (value: string | null): value is WorkshopStatus =>
  WORKSHOP_STATUSES.some((status) => status === value);

/** Lọc trên header (backoffice-erp-ui A5): kho và trạng thái. */
export const workshopHeaderFilters = (
  s: WorkshopListState,
): Partial<Record<string, ReactNode>> => ({
  [C.WAREHOUSE]: (
    <HeaderOptionFilter
      label={L.column.warehouse}
      value={s.warehouseId}
      options={s.warehouses}
      onChange={s.setWarehouseId}
      searchPlaceholder={L.optionSearch}
      emptyLabel={L.optionEmpty}
    />
  ),
  [C.STATUS]: (
    <HeaderOptionFilter
      label={L.column.status}
      value={s.status}
      options={WORKSHOP_STATUS_OPTIONS}
      onChange={(next) => s.setStatus(isStatus(next) ? next : null)}
      searchPlaceholder={L.optionSearch}
      emptyLabel={L.optionEmpty}
    />
  ),
});

export interface WorkshopRowHandlers {
  onEdit: (row: Workshop) => void;
  onChangeStatus: (row: Workshop) => void;
}

/** Cột bảng xưởng; cột thao tác chỉ có khi được sửa (`workshopActions().edit`). */
export function buildWorkshopColumns(
  handlers: WorkshopRowHandlers | null,
  progress: ProgressColumnOptions,
): ColumnDef<WorkshopRow>[] {
  const col = L.column;
  const columns: ColumnDef<WorkshopRow>[] = [
    codeCell<WorkshopRow>(C.CODE, col.code, (row) => row.code),
    {
      key: C.NAME,
      header: col.name,
      cell: (row) => (
        <span className={CELL.name}>
          <Cut text={row.name} />
        </span>
      ),
    },
    {
      key: C.STATUS,
      header: col.status,
      className: "whitespace-nowrap",
      cell: (row) => (
        <ToneDot
          tone={row.status === "ACTIVE" ? "positive" : "muted"}
          label={WORKSHOP_STATUS_LABELS[row.status]}
        />
      ),
    },
    stackCell<WorkshopRow>(
      C.WAREHOUSE,
      col.warehouse,
      (row) => row.warehouseCode ?? "—",
      (row) => row.warehouseName && <Cut text={row.warehouseName} />,
    ),
    ...progressColumns(progress),
    {
      key: C.METHODS,
      header: col.methods,
      cell: (row) => (
        <span
          className={`${CELL.text} line-clamp-2 block max-w-72 whitespace-normal`}
          title={methodNamesOf(row)}
        >
          {methodNamesOf(row)}
        </span>
      ),
    },
    {
      key: C.MANAGER,
      header: col.manager,
      cell: (row) => (
        <StackText
          main={row.managerName && <Cut text={row.managerName} />}
          sub={row.managerPhone && formatPhone(row.managerPhone)}
        />
      ),
    },
    {
      key: C.LEAD_DAYS,
      header: col.leadDays,
      align: "right",
      wrapHeader: true,
      cell: (row) => <span className={CELL.name}>{L.days(row.standardLeadDays)}</span>,
    },
  ];
  if (!handlers) return columns;
  return [...columns, actionsColumn(handlers)];
}

const actionsColumn = ({ onEdit, onChangeStatus }: WorkshopRowHandlers) =>
  rowActionsColumn<WorkshopRow>((row) => {
    const stopping = statusChangeOf(row) === "deactivate";
    return {
      label: L.rowActions(row.code),
      actions: [
        { label: L.edit, icon: Pencil, onSelect: () => onEdit(row) },
        {
          label: stopping ? L.deactivate : L.activate,
          icon: stopping ? PowerOff : Power,
          onSelect: () => onChangeStatus(row),
        },
      ],
    };
  }, C.ACTIONS);
