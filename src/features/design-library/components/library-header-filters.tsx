"use client";

import {
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_LIMITS,
  DESIGN_LIBRARY_STATUS_LABELS,
  DESIGN_LIBRARY_STATUSES,
} from "@/constants";

import {
  ColumnFilterButton,
  HeaderDateRangeFilter,
  HeaderNumberRangeFilter,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryGroup } from "@/features/design-library/types";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { LibraryFilters } from "./useLibraryFilters";

export const LIBRARY_STATUS_OPTIONS = DESIGN_LIBRARY_STATUSES.map((value) => ({
  value,
  label: DESIGN_LIBRARY_STATUS_LABELS[value],
}));
/** Nền và hình tối đa 4 màu, chữ tối đa 6. */
export const colourOptions = (kind: DesignLibraryKind): HeaderFilterOption[] =>
  Array.from({ length: DESIGN_LIBRARY_LIMITS.maxColours[kind] }, (_, i) => ({
    value: String(i + 1),
    label: L.colours(i + 1),
  }));

/** Lựa chọn nhóm; URL đang lọc theo nhóm không có trong danh mục thì vẫn hiện để bỏ được. */
export function groupOptions(
  groups: readonly LibraryGroup[],
  current: string | null,
): HeaderFilterOption[] {
  const options = groups.map((group) => ({ value: group.id, label: group.name }));
  return current && !options.some((option) => option.value === current)
    ? [...options, { value: current, label: L.chipUnknownGroup }]
    : options;
}

/** Lọc trên header từng cột, cùng khoá URL với bảng "Bộ lọc". */
export function libraryHeaderFilters(filters: LibraryFilters, groups: readonly LibraryGroup[]) {
  const { columns, set, status, setStatus } = filters;
  const text = { searchPlaceholder: L.filterSearch, emptyLabel: L.filterEmpty };
  return {
    name: (
      <ColumnFilterButton
        label={L.col.name}
        placeholder={L.columnSearch}
        value={columns.name}
        onChange={(name) => set({ name })}
      />
    ),
    group: (
      <HeaderOptionFilter
        label={L.col.group}
        value={columns.groupId}
        options={groupOptions(groups, columns.groupId)}
        onChange={(groupId) => set({ groupId })}
        {...text}
      />
    ),
    colourCount: (
      <HeaderOptionFilter
        label={L.col.colourCount}
        value={columns.colourCount === null ? null : String(columns.colourCount)}
        options={colourOptions(filters.kind)}
        onChange={(value) => set({ colourCount: value === null ? null : Number(value) })}
        {...text}
      />
    ),
    status: (
      <HeaderOptionFilter
        label={L.col.status}
        value={status ?? null}
        options={LIBRARY_STATUS_OPTIONS}
        onChange={(value) =>
          setStatus(DESIGN_LIBRARY_STATUSES.find((option) => option === value) ?? null)
        }
        {...text}
      />
    ),
    sortOrder: (
      <HeaderNumberRangeFilter
        label={L.col.sortOrder}
        from={columns.orderFrom}
        to={columns.orderTo}
        onChange={({ from, to }) => set({ orderFrom: from, orderTo: to })}
      />
    ),
    lastModifiedAt: (
      <HeaderDateRangeFilter
        label={L.col.lastModifiedAt}
        quickKind="past"
        from={columns.changedFrom}
        to={columns.changedTo}
        onChange={({ from, to }) => set({ changedFrom: from, changedTo: to })}
      />
    ),
  };
}
