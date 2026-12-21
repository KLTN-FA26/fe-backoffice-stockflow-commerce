"use client";

import {
  INK_MODE_LABELS,
  INK_MODES,
  OVER_LIMIT_POLICIES,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_LIST_LABELS as P,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUSES,
} from "@/constants";

import {
  columnSummaryItem,
  columnToolbarProps,
  type ColumnVisibility,
} from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { MethodListFilters } from "./useMethodListFilters";

const choices = (values: readonly string[], labels: Readonly<Record<string, string>>) =>
  values.map((value) => ({ value, label: labels[value] ?? value }));
const STATUS_OPTIONS = choices(PRINT_METHOD_STATUSES, PRINT_METHOD_STATUS_LABELS);

/**
 * Thanh công cụ danh sách cách in theo mẫu trang Sản phẩm: ô tìm chính, nút "Bộ lọc" (trạng thái, kiểu mực, vượt màu)
 * và "Ẩn hiện cột" ở thanh cấu hình kiểu Vercel, viên của lọc đang bật, "Đặt lại".
 */
export function MethodListToolbar<C extends string>({
  filters,
  columns,
  columnLabels,
  allColumns,
}: {
  filters: MethodListFilters;
  columns: ColumnVisibility<C>;
  columnLabels: Record<C, string>;
  allColumns: readonly C[];
}) {
  const { state, set, toggle } = filters;
  const panel = (
    key: "ink" | "policy",
    title: string,
    values: { value: string; label: string }[],
  ) => (
    <ListFilterColumn
      title={title}
      searchPlaceholder={P.filterSearch}
      emptyText={P.filterEmpty}
      options={values}
      isChecked={(value) => state[key] === value}
      onSelect={(value) => toggle(key, value)}
    />
  );
  return (
    <ListToolbar
      search={state.q}
      onSearchChange={(value) => set("q", value)}
      searchPlaceholder={P.methodSearch}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={state.status ? [state.status] : []}
      onToggleStatus={(value) => toggle("status", value)}
      onClearStatuses={() => set("status", null)}
      hasStatusFilter={Boolean(state.status)}
      filterPanel={
        <>
          {panel("ink", L.colInk, choices(INK_MODES, INK_MODE_LABELS))}
          {panel("policy", L.colPolicy, choices(OVER_LIMIT_POLICIES, OVER_LIMIT_POLICY_LABELS))}
        </>
      }
      hasPanelFilter={Boolean(state.ink || state.policy)}
      onClearPanelFilters={filters.clearPanel}
      {...columnToolbarProps(columns, columnLabels, allColumns)}
      summaryItems={[...filters.summaryItems, columnSummaryItem(columns)]}
      onResetAll={() => {
        filters.reset();
        columns.reset();
      }}
      resetDisabled={!filters.active && !columns.hasColumnConfig}
      controlsIn="summary"
    />
  );
}
