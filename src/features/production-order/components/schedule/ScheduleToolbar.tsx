"use client";

import { PRODUCTION_LABELS, UI_LABELS } from "@/constants";
import { isValidIsoDay } from "@/lib/date-range";
import { formatDate } from "@/lib/format";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { LOCKED_SCHEDULE_COLUMNS } from "./useScheduleColumns";

import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { ScheduleColumn, ScheduleColumnsState } from "./useScheduleColumns";
import type { ScheduleFiltersState } from "./useScheduleFilters";

const L = PRODUCTION_LABELS.schedule;
const OPEN_END = "…";
const ALERT_OPTIONS = [{ value: "alerts", label: L.alertsOnly }];

const labelOf = (options: HeaderFilterOption[], value: string | null) =>
  value === null ? L.all : (options.find((o) => o.value === value)?.label ?? value);
/** Ngày sửa tay sai định dạng trên URL → hiện nguyên chữ (formatDate ném lỗi với ngày không hợp lệ). */
const dayLabel = (value: string | null) =>
  value === null ? OPEN_END : isValidIsoDay(value) ? formatDate(value) : value;
const quoted = (label: string, value: string) => (value.trim() ? `${label} “${value}”` : null);

/** Chip thanh `Cấu hình` (data-table-mode-a §3): mỗi nhóm lọc một chip, X bỏ riêng nhóm đó. */
function summaryItems(
  state: ScheduleFiltersState,
  workshops: HeaderFilterOption[],
  warehouses: HeaderFilterOption[],
): ListSummaryItem[] {
  const { filters, set } = state;
  const columnSearch = [
    quoted(L.column.code, filters.code),
    quoted(L.column.order, filters.order),
  ].filter((part): part is string => part !== null);
  const hasRange = filters.from !== null || filters.to !== null;
  return [
    {
      label: L.summarySearch,
      value: filters.q.trim() ? `“${filters.q}”` : UI_LABELS.common.notEntered,
      active: filters.q.trim() !== "",
      onClear: () => set({ q: "" }),
    },
    {
      label: L.summaryColumnSearch,
      value: columnSearch.length > 0 ? columnSearch.join(", ") : UI_LABELS.common.notEntered,
      active: state.hasColumnSearch,
      onClear: () => set({ code: "", order: "" }),
    },
    {
      label: L.workshopFilter,
      value: labelOf(workshops, filters.workshopId),
      active: filters.workshopId !== null,
      onClear: () => set({ workshopId: null }),
    },
    {
      label: L.warehouseFilter,
      value: labelOf(warehouses, filters.warehouseId),
      active: filters.warehouseId !== null,
      onClear: () => set({ warehouseId: null }),
    },
    {
      label: L.dateRange,
      value: hasRange ? `${dayLabel(filters.from)} – ${dayLabel(filters.to)}` : L.all,
      active: hasRange,
      onClear: () => set({ from: null, to: null }),
    },
    {
      label: L.alertsFilter,
      value: L.alertsOnly,
      active: filters.alertsOnly,
      onClear: () => set({ alertsOnly: false }),
    },
  ];
}

function columnsItem(columns: ScheduleColumnsState): ListSummaryItem {
  return {
    label: L.summaryColumns,
    value: `${columns.visible.length}/${columns.available.length}`,
    active: columns.hasColumnConfig,
    onClear: columns.reset,
  };
}

/**
 * Toolbar lịch sản xuất (Mode A, style Vercel — backoffice-erp-ui A2–A4): hàng tìm chỉ có ô tìm; nút "Bộ lọc" (cột
 * Xưởng, Kho, Cảnh báo) và "Ẩn hiện cột" ở đầu thanh cấu hình, chip của bộ lọc đang bật. Đơn bán, khoảng ngày
 * lọc trên header cột của hai bảng.
 */
export function ScheduleToolbar({
  state,
  columns,
  workshops,
  warehouses,
}: {
  state: ScheduleFiltersState;
  /** Ẩn hiện cột của bảng Đơn sản xuất đang mở — chỉ truyền khi đang ở tab đó. */
  columns?: ScheduleColumnsState;
  workshops: HeaderFilterOption[];
  warehouses: HeaderFilterOption[];
}) {
  const { filters, set } = state;
  const panelColumn = (
    title: string,
    options: HeaderFilterOption[],
    value: string | null,
    onChange: (next: string | null) => void,
  ) =>
    options.length > 0 && (
      <ListFilterColumn
        title={title}
        searchPlaceholder={L.optionSearch}
        emptyText={L.optionEmpty}
        options={options}
        isChecked={(option) => option === value}
        onSelect={(option) => onChange(option === value ? null : option)}
      />
    );
  return (
    <ListToolbar<string, string, ScheduleColumn>
      controlsIn="summary"
      filterPanel={
        <>
          {panelColumn(L.workshopFilter, workshops, filters.workshopId, (workshopId) =>
            set({ workshopId }),
          )}
          {panelColumn(L.warehouseFilter, warehouses, filters.warehouseId, (warehouseId) =>
            set({ warehouseId }),
          )}
          <ListFilterColumn
            title={L.alertsFilter}
            searchPlaceholder={L.optionSearch}
            emptyText={L.optionEmpty}
            options={ALERT_OPTIONS}
            isChecked={() => filters.alertsOnly}
            onSelect={() => set({ alertsOnly: !filters.alertsOnly })}
          />
        </>
      }
      hasPanelFilter={
        filters.workshopId !== null || filters.warehouseId !== null || filters.alertsOnly
      }
      onClearPanelFilters={() => set({ workshopId: null, warehouseId: null, alertsOnly: false })}
      search={state.filters.q}
      onSearchChange={(q) => state.set({ q })}
      searchPlaceholder={L.searchPlaceholder}
      {...(columns && {
        columnOptions: columns.available.map((value) => ({ value, label: L.column[value] })),
        selectedColumns: columns.visible,
        defaultColumns: [...columns.available],
        lockedColumns: LOCKED_SCHEDULE_COLUMNS,
        visibleColumnCount: columns.visible.length,
        onToggleColumn: columns.toggle,
        onResetColumns: columns.reset,
        hasColumnConfig: columns.hasColumnConfig,
      })}
      // Chỉ chip của nhóm đang bật (data-table-mode-a §3) — thanh kiểu Vercel vẽ mọi item truyền vào
      summaryItems={[
        ...summaryItems(state, workshops, warehouses),
        ...(columns ? [columnsItem(columns)] : []),
      ].filter((item) => item.active)}
      onResetAll={() => {
        state.reset();
        columns?.reset();
      }}
      resetDisabled={!state.hasFilters && !columns?.hasColumnConfig}
    />
  );
}
