"use client";

import {
  DESIGN_LIBRARY_LABELS as L,
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_FAMILIES,
  SAMPLE_LAYOUTS,
} from "@/constants";

import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { LIBRARY_STATUS_OPTIONS } from "../library-header-filters";
import { SAMPLE_COLUMN_LABELS, SAMPLE_COLUMNS } from "./sample-columns";
import { FAMILY_OPTIONS, LAYOUT_OPTIONS } from "./sample-header-filters";
import { sampleSummaryItems } from "./sample-summary";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { SampleColumn } from "./sample-columns";
import type { SampleFilters } from "./useSampleFilters";

/** Thanh công cụ của tab Mẫu: ô tìm theo tên, bảng "Bộ lọc" (kiểu bố cục, loại sản phẩm, trạng thái), ẩn hiện cột. */
export function SampleListToolbar({
  filters,
  columns,
}: {
  filters: SampleFilters;
  columns: ColumnVisibility<SampleColumn>;
}) {
  const { columns: c, set, status } = filters;
  const text = { searchPlaceholder: L.filterSearch, emptyText: L.filterEmpty };
  return (
    <ListToolbar
      {...columnToolbarProps(columns, SAMPLE_COLUMN_LABELS, SAMPLE_COLUMNS)}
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
            title={S.col.layout}
            options={LAYOUT_OPTIONS}
            isChecked={(value) => c.layout === value}
            onSelect={(value) =>
              set({
                layout:
                  c.layout === value ? null : (SAMPLE_LAYOUTS.find((one) => one === value) ?? null),
              })
            }
            {...text}
          />
          <ListFilterColumn
            title={S.family}
            options={FAMILY_OPTIONS}
            isChecked={(value) => c.family === value}
            onSelect={(value) =>
              set({
                family:
                  c.family === value
                    ? null
                    : (SAMPLE_FAMILIES.find((one) => one === value) ?? null),
              })
            }
            {...text}
          />
        </>
      }
      hasPanelFilter={Boolean(c.layout || c.family)}
      onClearPanelFilters={() => set({ layout: null, family: null })}
      summaryItems={[...sampleSummaryItems(filters), columnSummaryItem(columns)]}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && !columns.hasColumnConfig}
      note={filters.hasRange ? S.pageOnlyNote : undefined}
    />
  );
}
