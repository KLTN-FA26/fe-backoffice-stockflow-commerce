"use client";

import { UI_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { QUEUE_COLUMNS } from "./constants";
import { QUEUE_STATUS_OPTIONS } from "./queue-header-filters";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { QueueColumn, QueueStatus } from "./constants";
import type { CartonCheckQueueState } from "./useCartonCheckQueueState";

const L = UI_LABELS.cartonCheck;
const COLUMN_NAMES: Record<QueueColumn, string> = L.queueColumns;

function columnSearchItem(s: CartonCheckQueueState): ListSummaryItem[] {
  const { order, picker, starter } = s.pageFilters;
  const parts = [
    order.trim() && `${L.queueColumns.order} “${order.trim()}”`,
    picker.trim() && `${L.queueColumns.picker} “${picker.trim()}”`,
    starter.trim() && `${L.queueColumns.starter} “${starter.trim()}”`,
  ].filter(Boolean);
  if (parts.length === 0) return [];
  return [
    {
      label: L.filters.summaryColumnSearch,
      value: parts.join(", "),
      active: true,
      onClear: () => {
        s.setOrderQ("");
        s.setPickerQ("");
        s.setStarterQ("");
      },
    },
  ];
}

/**
 * Toolbar hàng chờ kiểm thùng (Mode A, style Vercel — backoffice-erp-ui A2–A5): ô tìm chính (BE `search`: mã task, số
 * đơn, LPN / mã nhãn thùng); "Bộ lọc" (cột Trạng thái — BE `status`, chọn một) và "Ẩn hiện cột" ở thanh cấu hình, lọc
 * chữ từng cột ở header.
 * Kho là kho của tab theo kho — không có lọc kho.
 */
export function QueueToolbar({
  s,
  columns,
}: {
  s: CartonCheckQueueState;
  columns: ColumnVisibility<QueueColumn>;
}) {
  // BE nhận một trạng thái: chọn mục khác thay mục cũ, bấm lại mục đang chọn để bỏ
  const toggleStatus = (value: QueueStatus) =>
    s.status === value ? s.clearStatus() : s.setStatus(value);
  return (
    <ListToolbar<QueueStatus, string, QueueColumn>
      {...columnToolbarProps(columns, COLUMN_NAMES, QUEUE_COLUMNS)}
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.filters.searchPlaceholder}
      controlsIn="summary"
      // Bảng "Bộ lọc": ListToolbar thêm cột Trạng thái
      filterPanel={<></>}
      statusOptions={QUEUE_STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={toggleStatus}
      onClearStatuses={s.clearStatus}
      hasStatusFilter={s.status !== null}
      note={s.pageFiltered ? L.filters.pageScope : undefined}
      summaryItems={[
        ...(s.q.trim() !== ""
          ? [
              {
                label: L.filters.summarySearch,
                value: `“${s.q.trim()}”`,
                active: true,
                onClear: () => s.setQ(""),
              },
            ]
          : []),
        {
          label: L.filters.status,
          value: s.status ? L.statusFilter[s.status] : L.filters.all,
          active: s.status !== null,
          onClear: s.clearStatus,
        },
        ...columnSearchItem(s),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        s.clearFilters();
        columns.reset();
      }}
      resetDisabled={!s.filtered && !columns.hasColumnConfig}
    />
  );
}
