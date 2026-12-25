"use client";

import {
  CARTON_FILTER_STATUSES,
  CARTON_LIST_COLUMNS as C,
  CARTON_LIST_LABELS as L,
} from "@/constants";
import { STOCK_STATUSES, stockStatusDisplay } from "@/constants/inventory";
import { statusLabelVi } from "@/lib/status-map";

import {
  ColumnFilterButton,
  HeaderFilterPopover,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";
import { Input } from "@/components/ui/input";

import { packageStatusDisplay } from "./carton-cells";

import type { ReactNode } from "react";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { CartonFiltersState } from "./useCartonFilters";

const H = L.column;

const label = (display: string) => statusLabelVi(display, "stock") ?? display;
export const STOCK_STATUS_OPTIONS: HeaderFilterOption[] = STOCK_STATUSES.map((value) => ({
  value,
  label: label(stockStatusDisplay(value)),
}));
export const PACKAGE_STATUS_OPTIONS: HeaderFilterOption[] = CARTON_FILTER_STATUSES.map((value) => ({
  value,
  label: label(packageStatusDisplay(value)),
}));

/** Giá trị đang lọc trên URL mà danh sách không có (link cũ, không còn quyền) vẫn phải có ô để bỏ (§4.1). */
export function withCurrent(
  options: HeaderFilterOption[],
  value: string | null,
): HeaderFilterOption[] {
  if (value === null || options.some((option) => option.value === value)) return options;
  return [...options, { value, label: value }];
}

/**
 * Lọc cột "LPN / Lô". BE chỉ có một tham số tìm LPN (`q`, một phần mã, ≥ 3 ký tự) nên ô LPN dùng chung `q` với ô tìm
 * chính; ô lô khớp đúng mã.
 */
function LpnLotFilter({ filters: { state, set } }: { filters: CartonFiltersState }) {
  const field = (value: string, placeholder: string, onChange: (next: string) => void) => (
    <Input
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="bg-bg-surface h-8 text-[0.8125rem]"
    />
  );
  return (
    <HeaderFilterPopover
      label={H.lpn}
      active={Boolean(state.q.trim() || state.lot.trim())}
      onClear={() => set({ q: "", lot: "" })}
    >
      <div className="grid gap-2 px-1 pt-1">
        {field(state.q, L.searchPlaceholder, (q) => set({ q }))}
        {field(state.lot, L.exactFilter(H.lot), (lot) => set({ lot }))}
      </div>
    </HeaderFilterPopover>
  );
}

/**
 * Nút lọc trên header bảng thùng — mọi lọc là tham số BE. LPN = một phần mã (chung ô tìm chính); SKU / vị trí / lô khớp
 * ĐÚNG mã (BE so bằng nhau), placeholder nói rõ để người dùng không tưởng lọc hỏng khi gõ một phần.
 */
export function cartonHeaderFilters(
  filters: CartonFiltersState,
  warehouses: HeaderFilterOption[],
): Partial<Record<string, ReactNode>> {
  const { state, set } = filters;
  const text = (column: string, value: string, onChange: (next: string) => void) => (
    <ColumnFilterButton
      label={column}
      value={value}
      placeholder={L.exactFilter(column)}
      onChange={onChange}
    />
  );
  const option = (
    column: string,
    values: HeaderFilterOption[],
    value: string | null,
    onChange: (next: string | null) => void,
  ) =>
    values.length > 0 && (
      <HeaderOptionFilter
        label={column}
        value={value}
        options={values}
        onChange={onChange}
        searchPlaceholder={L.optionSearch}
        emptyLabel={L.optionEmpty}
      />
    );
  return {
    [C.LPN]: <LpnLotFilter filters={filters} />,
    [C.PRODUCT]: text(H.product, state.sku, (sku) => set({ sku })),
    [C.WAREHOUSE]: option(
      H.warehouse,
      withCurrent(warehouses, state.warehouse),
      state.warehouse,
      (warehouse) => set({ warehouse }),
    ),
    [C.LOCATION]: text(H.location, state.location, (location) => set({ location })),
    [C.STATUS]: option(H.status, PACKAGE_STATUS_OPTIONS, state.status, (value) =>
      set({ status: CARTON_FILTER_STATUSES.find((status) => status === value) ?? null }),
    ),
    [C.STOCK_STATUS]: option(H.stockStatus, STOCK_STATUS_OPTIONS, state.stockStatus, (value) =>
      set({ stockStatus: STOCK_STATUSES.find((status) => status === value) ?? null }),
    ),
  };
}
