"use client";

import { FULFILLMENT_COLUMNS as C, UI_LABELS } from "@/constants";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { COLUMN_LABELS, DATA_COLUMNS, LOCKED_COLUMNS, defaultColumns } from "./constants";
import { PICK_STATUS_OPTIONS } from "./task-header-filters";

import type { PickApiStatus } from "@/constants";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { TaskFilterLabels } from "./useTaskFilterLabels";
import type { TaskListState } from "./useTaskListState";

const F = UI_LABELS.fulfillment.filter;
const COLUMN_OPTIONS = DATA_COLUMNS.map((value) => ({
  value,
  label: COLUMN_LABELS[value] ?? value,
}));

/** Chip thanh `Cấu hình` (data-table-mode-a §3): mỗi nhóm một chip, X bỏ riêng nhóm đó. */
function summaryItems(
  s: TaskListState,
  labels: TaskFilterLabels,
  showAssignee: boolean,
): ListSummaryItem[] {
  return [
    ...(s.q.trim() !== ""
      ? [
          {
            label: F.summarySearch,
            value: `“${s.q.trim()}”`,
            active: true,
            onClear: () => s.setQ(""),
          },
        ]
      : []),
    {
      label: F.status,
      value: labels.status ?? F.allStatuses,
      active: s.status !== null,
      onClear: () => s.setStatus(null),
    },
    ...(showAssignee || s.assignee !== null
      ? [
          {
            label: F.assignee,
            value: labels.assignee ?? F.allAssignees,
            active: s.assignee !== null,
            onClear: () => s.setAssignee(null),
          },
        ]
      : []),
    ...(s.pageFiltered
      ? [
          {
            label: F.summaryColumnSearch,
            value: [
              s.taskQ.trim() && `${COLUMN_LABELS[C.TASK]} “${s.taskQ.trim()}”`,
              s.orderQ.trim() && `${COLUMN_LABELS[C.ORDER]} “${s.orderQ.trim()}”`,
            ]
              .filter(Boolean)
              .join(", "),
            active: true,
            onClear: () => {
              s.setTaskQ("");
              s.setOrderQ("");
            },
          },
        ]
      : []),
    {
      label: F.columns,
      value: `${s.visibleColumnCount}/${DATA_COLUMNS.length}`,
      active: s.hasColumnConfig,
      onClear: s.resetColumns,
    },
  ];
}

/**
 * Toolbar danh sách task (Mode A, style Vercel — data-table-mode-a §2–§3): ô tìm chính (BE `search`: mã task, số đơn,
 * LPN) bên trái; lọc một trạng thái pick (BE `status`) qua công cụ Lọc trạng thái, người được gán lọc trên header cột, ẩn
 * hiện cột nằm trên thanh cấu hình (`controlsIn="summary"`); nút tạo ở thanh breadcrumb. "Đặt lại" xoá cả lọc lẫn cột.
 */
export function TaskListToolbar({
  s,
  scopeNote,
  labels,
  showAssignee,
  assigneeOptions,
}: {
  s: TaskListState;
  scopeNote: string;
  labels: TaskFilterLabels;
  /** Người dùng lọc được người được gán (chip luôn hiện); không thì chip chỉ hiện khi URL đang lọc. */
  showAssignee: boolean;
  /** Người của kho cho cột "Người được gán" của bảng "Bộ lọc". */
  assigneeOptions: readonly HeaderFilterOption[];
}) {
  // BE nhận MỘT trạng thái: chọn mục khác thay mục cũ, bấm lại mục đang chọn để bỏ
  const toggleStatus = (value: PickApiStatus) => s.setStatus(s.status === value ? null : value);
  return (
    <ListToolbar<PickApiStatus, string, string>
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={F.searchPlaceholder}
      controlsIn="summary"
      // Bảng "Bộ lọc" (backoffice-erp-ui A3–A4): cột Người được gán (nếu được lọc) + cột Trạng thái do ListToolbar thêm
      filterPanel={
        showAssignee && assigneeOptions.length > 0 ? (
          <ListFilterColumn
            title={F.assignee}
            searchPlaceholder={F.assigneeSearch}
            emptyText={F.assigneeEmpty}
            options={assigneeOptions}
            isChecked={(value) => value === s.assignee}
            onSelect={(value) => s.setAssignee(value === s.assignee ? null : value)}
          />
        ) : (
          <></>
        )
      }
      hasPanelFilter={s.assignee !== null}
      onClearPanelFilters={() => s.setAssignee(null)}
      statusOptions={PICK_STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={toggleStatus}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={s.status !== null}
      columnOptions={COLUMN_OPTIONS}
      selectedColumns={s.config.visibleColumns}
      defaultColumns={defaultColumns(s.scope)}
      lockedColumns={LOCKED_COLUMNS}
      visibleColumnCount={s.visibleColumnCount}
      onToggleColumn={s.toggleColumn}
      onResetColumns={s.resetColumns}
      hasColumnConfig={s.hasColumnConfig}
      // Phạm vi do BE quyết theo quyền — chỉ để đọc: một dòng chữ luôn hiện, không phải chip của thanh Cấu hình
      note={
        s.pageFiltered ? `${F.scope}: ${scopeNote} · ${F.pageScope}` : `${F.scope}: ${scopeNote}`
      }
      summaryItems={summaryItems(s, labels, showAssignee)}
      onResetAll={() => {
        s.clearFilters();
        s.resetColumns();
      }}
      resetDisabled={!s.hasFilters && !s.hasColumnConfig}
    />
  );
}
