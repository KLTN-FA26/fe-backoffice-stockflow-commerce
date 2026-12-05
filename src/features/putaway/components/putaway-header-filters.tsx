"use client";

import {
  PUTAWAY_COLUMNS as C,
  PUTAWAY_LABELS,
  PUTAWAY_SOURCES,
  PUTAWAY_TASK_STATUSES,
} from "@/constants";
import { statusLabelVi } from "@/lib/status-map";

import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import type { ReactNode } from "react";
import type { PutawayFiltersState } from "./usePutawayFilters";

const L = PUTAWAY_LABELS;
const H = L.headerFilter;
const SOURCE_OPTIONS = PUTAWAY_SOURCES.map((value) => ({ value, label: L.source[value] }));
const STATUS_OPTIONS = PUTAWAY_TASK_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "putaway") ?? value,
}));

/** Bật / tắt một giá trị trong danh sách chọn nhiều. */
const toggle = <T extends string>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/**
 * Lọc trên header bảng cất hàng (backoffice-erp-ui A5): LPN / SKU / lô / vị trí gõ chữ, nguồn + trạng thái chọn nhiều.
 * BE không có tham số lọc → tất cả lọc trên dòng đã tải (`filterPutawayColumns`), không gọi lại API.
 */
export function putawayHeaderFilters(
  state: PutawayFiltersState,
): Partial<Record<string, ReactNode>> {
  const { filters, set } = state;
  const text = (key: "pLpn" | "pSku" | "pLot" | "pLoc", column: string) => (
    <ColumnFilterButton
      label={column}
      value={filters[key]}
      placeholder={H.placeholder(column)}
      onChange={(value) => set({ [key]: value })}
    />
  );
  return {
    [C.LPN]: text("pLpn", L.column[C.LPN]),
    [C.SKU]: text("pSku", L.column[C.SKU]),
    [C.LOT]: text("pLot", L.column[C.LOT]),
    [C.SOURCE_LOCATION]: text("pLoc", L.column[C.SOURCE_LOCATION]),
    [C.SOURCE]: (
      <HeaderMultiOptionFilter
        label={L.column[C.SOURCE]}
        values={filters.pSource}
        options={SOURCE_OPTIONS}
        onToggle={(value) => {
          const source = PUTAWAY_SOURCES.find((item) => item === value);
          if (source) set({ pSource: toggle(filters.pSource, source) });
        }}
        onClear={() => set({ pSource: [] })}
        searchPlaceholder={H.optionSearch}
        emptyLabel={H.optionEmpty}
      />
    ),
    [C.STATUS]: (
      <HeaderMultiOptionFilter
        label={L.column[C.STATUS]}
        values={filters.pStatus}
        options={STATUS_OPTIONS}
        onToggle={(value) => {
          const status = PUTAWAY_TASK_STATUSES.find((item) => item === value);
          if (status) set({ pStatus: toggle(filters.pStatus, status) });
        }}
        onClear={() => set({ pStatus: [] })}
        searchPlaceholder={H.optionSearch}
        emptyLabel={H.optionEmpty}
      />
    ),
  };
}
