"use client";

import {
  CYCLE_COUNT_COLUMNS as C,
  CYCLE_COUNT_LABELS,
  CYCLE_COUNT_STATUSES,
  CYCLE_COUNT_TRIGGER_LABELS,
} from "@/constants/cycle-count";

import { formatDate } from "@/lib/format/date";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import {
  CYCLE_COUNT_STATUS_OPTIONS,
  CYCLE_COUNT_TRIGGER_OPTIONS,
  cycleCountStatusLabel,
  MINE,
} from "./cycle-count-header-filters";

import { CYCLE_COUNT_DATA_COLUMNS, LOCKED_CYCLE_COUNT_COLUMNS } from "./useCycleCountColumns";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { useCycleCountFilters } from "../use-cycle-count-filters";
import type { CycleCountColumn, CycleCountColumnsState } from "./useCycleCountColumns";

type CycleCountStatus = (typeof CYCLE_COUNT_STATUSES)[number];
type FiltersState = ReturnType<typeof useCycleCountFilters>;

const L = CYCLE_COUNT_LABELS;
const COLUMN_LABELS: Record<CycleCountColumn, string> = {
  [C.NUMBER]: L.number,
  [C.TRIGGER]: L.trigger,
  [C.STATUS]: L.status,
  [C.ASSIGNEE]: L.counter,
  [C.BLIND]: L.blind,
  [C.PROGRESS]: L.progress,
  [C.VARIANCES]: L.variances,
  [C.PLANNED_DATE]: L.plannedDate,
};
const COLUMN_OPTIONS = CYCLE_COUNT_DATA_COLUMNS.map((value) => ({
  value,
  label: COLUMN_LABELS[value],
}));

// Ngày trên URL sai định dạng → hiện nguyên chữ (formatDate ném lỗi), data-table-mode-a §4.1
function dayLabel(day: string): string {
  if (!day) return "…";
  try {
    return formatDate(day);
  } catch {
    return day;
  }
}

/** Chip thanh `Cấu hình` (data-table-mode-a §3): mỗi nhóm một chip, X bỏ riêng nhóm đó. */
function summaryItems(state: FiltersState, columns: CycleCountColumnsState): ListSummaryItem[] {
  return [
    {
      label: L.status,
      value: state.status ? cycleCountStatusLabel(state.status) : L.all,
      active: Boolean(state.status),
      onClear: () => void state.setStatus(null),
    },
    {
      label: L.counter,
      value: state.mine ? L.mine : L.all,
      active: state.mine,
      onClear: () => void state.setMine(false),
    },
    {
      label: L.trigger,
      value: state.pageFilters.trigger
        ? CYCLE_COUNT_TRIGGER_LABELS[state.pageFilters.trigger]
        : L.all,
      active: Boolean(state.pageFilters.trigger),
      onClear: () => void state.setTrigger(null),
    },
    ...(state.pageFilters.code.trim()
      ? [
          {
            label: L.summaryColumnSearch,
            value: `${L.number} “${state.pageFilters.code}”`,
            active: true,
            onClear: () => void state.setCode(""),
          },
        ]
      : []),
    ...(state.pageFilters.from || state.pageFilters.to
      ? [
          {
            label: L.plannedDate,
            value: `${dayLabel(state.pageFilters.from)} – ${dayLabel(state.pageFilters.to)}`,
            active: true,
            onClear: () => void state.setRange({ from: "", to: "" }),
          },
        ]
      : []),
    {
      label: L.summaryColumns,
      value: `${columns.visible.length}/${CYCLE_COUNT_DATA_COLUMNS.length}`,
      active: columns.hasColumnConfig,
      onClear: columns.reset,
    },
  ];
}

/**
 * Toolbar danh sách phiếu kiểm kê (Mode A, style Vercel): không có search chính — BE không có tham số tìm cho danh
 * sách phân trang phía server. "Bộ lọc" (Nguồn phiếu + Trạng thái) và "Ẩn hiện cột" nằm trên thanh cấu hình
 * (`controlsIn="summary"`, backoffice-erp-ui A3–A4); lọc từng cột ở header (`cycle-count-header-filters`); nút lập phiếu ở
 * thanh breadcrumb (`CycleCountList`).
 */
export function CycleCountToolbar({
  state,
  columns,
}: {
  state: FiltersState;
  columns: CycleCountColumnsState;
}) {
  const status = state.status;
  return (
    <ListToolbar<CycleCountStatus, string, CycleCountColumn>
      controlsIn="summary"
      filterPanel={
        <>
          <ListFilterColumn
            title={L.counter}
            searchPlaceholder={L.columnSearch(L.counter)}
            emptyText={L.counterEmpty}
            options={[{ value: MINE, label: L.mine }]}
            isChecked={() => state.mine}
            onSelect={() => void state.setMine(!state.mine)}
          />
          <ListFilterColumn
            title={L.trigger}
            searchPlaceholder={L.triggerSearch}
            emptyText={L.triggerEmpty}
            options={CYCLE_COUNT_TRIGGER_OPTIONS}
            isChecked={(value) => value === state.pageFilters.trigger}
            // Chọn một: bấm lại mục đang chọn để bỏ
            onSelect={(value) =>
              void state.setTrigger(value === state.pageFilters.trigger ? null : value)
            }
          />
        </>
      }
      hasPanelFilter={Boolean(state.pageFilters.trigger) || state.mine}
      // Mã / nguồn / ngày kiểm lọc phía FE: chỉ thấy dòng của trang đã tải (backoffice-erp-ui A5)
      note={state.pageFiltered ? L.pageScope : undefined}
      onClearPanelFilters={() => {
        void state.setTrigger(null);
        void state.setMine(false);
      }}
      statusOptions={CYCLE_COUNT_STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      // BE nhận MỘT trạng thái → chọn một, bấm lại để bỏ
      onToggleStatus={(value) => void state.setStatus(status === value ? null : value)}
      onClearStatuses={() => void state.setStatus(null)}
      hasStatusFilter={Boolean(status)}
      columnOptions={COLUMN_OPTIONS}
      selectedColumns={columns.visible}
      defaultColumns={[...CYCLE_COUNT_DATA_COLUMNS]}
      lockedColumns={LOCKED_CYCLE_COUNT_COLUMNS}
      visibleColumnCount={columns.visible.length}
      onToggleColumn={columns.toggle}
      onResetColumns={columns.reset}
      hasColumnConfig={columns.hasColumnConfig}
      summaryItems={summaryItems(state, columns)}
      onResetAll={() => {
        void state.reset();
        columns.reset();
      }}
      resetDisabled={!state.hasFilters && !columns.hasColumnConfig}
    />
  );
}
