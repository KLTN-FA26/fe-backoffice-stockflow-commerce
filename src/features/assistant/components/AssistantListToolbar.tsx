"use client";

import { UI_LABELS } from "@/constants";
import { ASSISTANT_LIST_LABELS as L } from "@/constants/labels-assistant-lists";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { ReactNode } from "react";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { ListColumnsState } from "./useListColumns";

export interface ListFacet {
  title: string;
  options: readonly HeaderFilterOption[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  onClear: () => void;
}

const quoted = (value: string) => `“${value.trim()}”`;

/**
 * Toolbar của hai trang danh sách trợ lý (Mode A, style Vercel — backoffice-erp-ui A2–A4): hàng tìm chỉ có ô tìm;
 * nút "Bộ lọc" (một nhóm chọn nhiều) và "Ẩn hiện cột" ở đầu thanh cấu hình kèm chip của nhóm đang bật. Lọc chữ theo
 * cột nằm trên header bảng — chip "Tìm trong cột" gom lại.
 */
export function AssistantListToolbar<C extends string>({
  search,
  onSearchChange,
  searchPlaceholder,
  columnSearch,
  onClearColumnSearch,
  facet,
  columns,
  columnLabels,
  hasFilters,
  onResetFilters,
  note,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  /** Lọc chữ đang bật trên header cột, dạng "Nhãn “chữ”". */
  columnSearch: readonly string[];
  onClearColumnSearch: () => void;
  facet: ListFacet;
  columns: ListColumnsState<C>;
  columnLabels: Record<C, string>;
  hasFilters: boolean;
  onResetFilters: () => void;
  note?: ReactNode;
}) {
  const summary: ListSummaryItem[] = [
    {
      label: L.summarySearch,
      value: search.trim() ? quoted(search) : UI_LABELS.common.notEntered,
      active: search.trim() !== "",
      onClear: () => onSearchChange(""),
    },
    {
      label: L.summaryColumnSearch,
      value: columnSearch.join(", "),
      active: columnSearch.length > 0,
      onClear: onClearColumnSearch,
    },
    {
      label: facet.title,
      value: facet.options
        .filter((option) => facet.selected.includes(option.value))
        .map((option) => option.label)
        .join(", "),
      active: facet.selected.length > 0,
      onClear: facet.onClear,
    },
    {
      label: L.summaryColumns,
      value: `${columns.visible.length}/${columns.available.length}`,
      active: columns.hasColumnConfig,
      onClear: columns.reset,
    },
  ];
  return (
    <ListToolbar<string, string, C>
      controlsIn="summary"
      search={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={searchPlaceholder}
      filterPanel={
        <ListFilterColumn
          title={facet.title}
          searchPlaceholder={L.optionSearch}
          emptyText={L.optionEmpty}
          options={facet.options}
          isChecked={(value) => facet.selected.includes(value)}
          onSelect={facet.onToggle}
        />
      }
      hasPanelFilter={facet.selected.length > 0}
      onClearPanelFilters={facet.onClear}
      columnOptions={columns.available.map((value) => ({ value, label: columnLabels[value] }))}
      selectedColumns={columns.visible}
      defaultColumns={[...columns.available]}
      lockedColumns={[...columns.locked]}
      visibleColumnCount={columns.visible.length}
      onToggleColumn={columns.toggle}
      onResetColumns={columns.reset}
      hasColumnConfig={columns.hasColumnConfig}
      // Chỉ chip của nhóm đang bật (data-table-mode-a §3)
      summaryItems={summary.filter((item) => item.active)}
      onResetAll={() => {
        onResetFilters();
        columns.reset();
      }}
      resetDisabled={!hasFilters && !columns.hasColumnConfig}
      note={note}
    />
  );
}

/** Chip "Tìm trong cột": các ô lọc chữ đang có giá trị. */
export function columnSearchParts(entries: readonly (readonly [string, string])[]): string[] {
  return entries
    .filter(([, value]) => value.trim() !== "")
    .map(([label, value]) => `${label} ${quoted(value)}`);
}
