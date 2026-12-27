"use client";

import {
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_STATUSES,
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_FAMILIES,
  SAMPLE_FAMILY_LABELS,
  SAMPLE_LAYOUT_LABELS,
  SAMPLE_LAYOUTS,
} from "@/constants";

import {
  ColumnFilterButton,
  HeaderDateRangeFilter,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import { LIBRARY_STATUS_OPTIONS } from "../library-header-filters";
import { SAMPLE_PLACE_COLUMNS } from "./sample-columns";

import type { SampleFilters } from "./useSampleFilters";

export const LAYOUT_OPTIONS = SAMPLE_LAYOUTS.map((value) => ({
  value,
  label: SAMPLE_LAYOUT_LABELS[value],
}));
export const FAMILY_OPTIONS = SAMPLE_FAMILIES.map((value) => ({
  value,
  label: SAMPLE_FAMILY_LABELS[value],
}));

/** Lọc trên header từng cột, cùng khoá URL với bảng "Bộ lọc". Cột của một loại sản phẩm lọc mẫu dùng cho loại đó. */
export function sampleHeaderFilters({ columns, set, status, setStatus }: SampleFilters) {
  const text = { searchPlaceholder: L.filterSearch, emptyLabel: L.filterEmpty };
  const places = Object.fromEntries(
    SAMPLE_FAMILIES.map((family) => [
      SAMPLE_PLACE_COLUMNS[family],
      <HeaderOptionFilter
        key={family}
        label={SAMPLE_FAMILY_LABELS[family]}
        value={columns.family === family ? family : null}
        options={[{ value: family, label: S.familyOnly(SAMPLE_FAMILY_LABELS[family]) }]}
        onChange={(value) => set({ family: value === null ? null : family })}
        {...text}
      />,
    ]),
  );
  return {
    ...places,
    name: (
      <ColumnFilterButton
        label={S.col.name}
        placeholder={L.columnSearch}
        value={columns.name}
        onChange={(name) => set({ name })}
      />
    ),
    status: (
      <HeaderOptionFilter
        label={S.col.status}
        value={status ?? null}
        options={LIBRARY_STATUS_OPTIONS}
        onChange={(value) =>
          setStatus(DESIGN_LIBRARY_STATUSES.find((option) => option === value) ?? null)
        }
        {...text}
      />
    ),
    layout: (
      <HeaderOptionFilter
        label={S.col.layout}
        value={columns.layout}
        options={LAYOUT_OPTIONS}
        onChange={(value) => set({ layout: SAMPLE_LAYOUTS.find((one) => one === value) ?? null })}
        {...text}
      />
    ),
    lastModifiedAt: (
      <HeaderDateRangeFilter
        label={S.col.lastModifiedAt}
        quickKind="past"
        from={columns.changedFrom}
        to={columns.changedTo}
        onChange={({ from, to }) => set({ changedFrom: from, changedTo: to })}
      />
    ),
  };
}
