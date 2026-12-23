"use client";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { LIBRARY_COLUMN_LABELS, LIBRARY_COLUMNS } from "./library-columns";
import {
  groupOptions,
  LIBRARY_COLOUR_OPTIONS,
  LIBRARY_STATUS_OPTIONS,
} from "./library-header-filters";
import { librarySummaryItems } from "./library-summary";

import type { ReactNode } from "react";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { LibraryGroup } from "@/features/design-library/types";
import type { LibraryColumn } from "./library-columns";
import type { LibraryFilters } from "./useLibraryFilters";

/** Thanh công cụ: ô tìm theo tên, bảng "Bộ lọc" (nhóm, số màu, trạng thái), ẩn hiện cột, nút "Nhóm mẫu". */
export function LibraryListToolbar({
  filters,
  groups,
  columns,
  actions,
}: {
  filters: LibraryFilters;
  groups: readonly LibraryGroup[];
  columns: ColumnVisibility<LibraryColumn>;
  actions?: ReactNode;
}) {
  const { columns: c, set, status } = filters;
  const text = { searchPlaceholder: L.filterSearch, emptyText: L.filterEmpty };
  return (
    <ListToolbar
      {...columnToolbarProps(columns, LIBRARY_COLUMN_LABELS, LIBRARY_COLUMNS)}
      controlsIn="summary"
      search={filters.filters.q}
      onSearchChange={(value) => void filters.filters.setQ(value)}
      searchPlaceholder={L.search}
      statusOptions={LIBRARY_STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => filters.setStatus(status === value ? null : value)}
      onClearStatuses={() => filters.setStatus(null)}
      hasStatusFilter={Boolean(status)}
      filterPanel={
        <>
          <ListFilterColumn
            title={L.col.group}
            options={groupOptions(groups, c.groupId)}
            isChecked={(value) => c.groupId === value}
            onSelect={(value) => set({ groupId: c.groupId === value ? null : value })}
            {...text}
          />
          <ListFilterColumn
            title={L.col.colourCount}
            options={LIBRARY_COLOUR_OPTIONS}
            isChecked={(value) => c.colourCount === Number(value)}
            onSelect={(value) =>
              set({ colourCount: c.colourCount === Number(value) ? null : Number(value) })
            }
            {...text}
          />
        </>
      }
      hasPanelFilter={Boolean(c.groupId || c.colourCount)}
      onClearPanelFilters={() => set({ groupId: null, colourCount: null })}
      summaryItems={[
        ...librarySummaryItems(filters, groups.find((group) => group.id === c.groupId)?.name),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && !columns.hasColumnConfig}
      note={filters.hasRange ? L.pageOnlyNote : undefined}
      actions={actions}
    />
  );
}
