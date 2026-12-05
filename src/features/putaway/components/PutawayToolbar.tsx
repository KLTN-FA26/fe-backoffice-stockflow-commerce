"use client";

import { PUTAWAY_LABELS, PUTAWAY_TRIP_PERMISSIONS, UI_LABELS } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { useCan } from "@/lib/auth";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { TripOpenButton } from "./trip/TripOpenButton";
import { LOCKED_PUTAWAY_COLUMNS, PUTAWAY_DATA_COLUMNS } from "./usePutawayColumns";

import type { ReactNode } from "react";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { PutawayColumn, PutawayColumnsState } from "./usePutawayColumns";
import type { PutawayFiltersState } from "./usePutawayFilters";

const L = PUTAWAY_LABELS;
const COLUMN_OPTIONS = PUTAWAY_DATA_COLUMNS.map((value) => ({ value, label: L.column[value] }));
const H = L.headerFilter;

/** Chip "Tìm trong cột": gom các ô chữ trên header đang có giá trị — `LPN “000020”, Lô “PRD”`. */
function columnSearchText(state: PutawayFiltersState): string {
  const { filters } = state;
  return (
    [
      [L.column.lpn, filters.pLpn],
      [L.column.sku, filters.pSku],
      [L.column.lot, filters.pLot],
      [L.column.sourceLocation, filters.pLoc],
    ] as const
  )
    .filter(([, value]) => value.trim() !== "")
    .map(([label, value]) => `${label} “${value.trim()}”`)
    .join(", ");
}

/** Chip thanh `Cấu hình` (data-table-mode-a §3): mỗi nhóm một chip, X bỏ riêng nhóm đó. */
function summaryItems(state: PutawayFiltersState, columns: PutawayColumnsState): ListSummaryItem[] {
  const { filters, set } = state;
  return [
    {
      label: L.summarySearch,
      value: filters.q.trim() ? `“${filters.q}”` : UI_LABELS.common.notEntered,
      active: filters.q.trim() !== "",
      onClear: () => set({ q: "" }),
    },
    ...(filters.receipt
      ? [
          {
            label: L.receiptFilter,
            value: L.receipt,
            active: true,
            onClear: () => set({ receipt: null }),
          },
        ]
      : []),
    {
      label: H.summaryColumnSearch,
      value: columnSearchText(state),
      active: state.hasColumnText,
      onClear: () => set({ pLpn: "", pSku: "", pLot: "", pLoc: "" }),
    },
    {
      label: H.summarySource,
      value: filters.pSource.map((source) => L.source[source]).join(", "),
      active: filters.pSource.length > 0,
      onClear: () => set({ pSource: [] }),
    },
    {
      label: H.summaryStatus,
      value: filters.pStatus.map((status) => statusLabelVi(status, "putaway") ?? status).join(", "),
      active: filters.pStatus.length > 0,
      onClear: () => set({ pStatus: [] }),
    },
    {
      label: L.summaryColumns,
      value: `${columns.visible.length}/${PUTAWAY_DATA_COLUMNS.length}`,
      active: columns.hasColumnConfig,
      onClear: columns.reset,
    },
  ];
}

/**
 * Toolbar danh sách cất hàng (Mode A, style Vercel): search chính (lọc client — BE không có tìm kiếm), ẩn hiện cột,
 * thanh `Cấu hình`. Kho là kho của tab — không có ô chọn kho. Một ô tìm duy nhất cho LPN / SKU / lô / vị trí.
 */
export function PutawayToolbar({
  state,
  columns,
  printAction,
  tripLpns,
}: {
  state: PutawayFiltersState;
  columns: PutawayColumnsState;
  /** Nút "In phiếu cất hàng" — vắng khi không có quyền in. */
  printAction?: ReactNode;
  /** LPN của các dòng đang chọn — nút chuyến xếp chúng lên xe. */
  tripLpns?: readonly string[];
}) {
  const canTrip = useCan(PUTAWAY_TRIP_PERMISSIONS.viewPage);
  return (
    <ListToolbar<string, string, PutawayColumn>
      controlsIn="summary"
      actions={
        <>
          {printAction}
          {/* Gom nhiều thùng lên một xe (docs 05 §4.5) — chuyến mở ở kho của tab */}
          {canTrip && <TripOpenButton lpns={tripLpns} />}
        </>
      }
      search={state.filters.q}
      onSearchChange={(q) => state.set({ q })}
      searchPlaceholder={L.searchPlaceholder}
      columnOptions={COLUMN_OPTIONS}
      selectedColumns={columns.visible}
      defaultColumns={[...PUTAWAY_DATA_COLUMNS]}
      lockedColumns={LOCKED_PUTAWAY_COLUMNS}
      visibleColumnCount={columns.visible.length}
      onToggleColumn={columns.toggle}
      onResetColumns={columns.reset}
      hasColumnConfig={columns.hasColumnConfig}
      summaryItems={summaryItems(state, columns)}
      onResetAll={() => {
        state.reset();
        columns.reset();
      }}
      resetDisabled={!state.hasFilters && !columns.hasColumnConfig}
    />
  );
}
