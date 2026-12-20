"use client";

import {
  PRINT_LIST_LABELS as P,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUSES,
  PRINT_TYPE_LABELS as T,
} from "@/constants";

import {
  columnSummaryItem,
  columnToolbarProps,
  type ColumnVisibility,
} from "@/hooks/use-column-visibility";

import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { TypeListFilters } from "./useTypeListFilters";

type Option = { value: string; label: string };
const STATUS_OPTIONS = PRINT_METHOD_STATUSES.map((value) => ({
  value,
  label: PRINT_METHOD_STATUS_LABELS[value],
}));
const TEXT = { searchPlaceholder: P.filterSearch, emptyLabel: P.filterEmpty };

/** Lọc trên header từng cột dữ liệu của bảng loại (cùng khoá URL với "Bộ lọc"). */
export function typeHeaderFilters(
  filters: TypeListFilters,
  facets: { shapes: Option[]; materials: Option[] },
) {
  const { state, set } = filters;
  const choice = (key: "status" | "shape" | "material", label: string, options: Option[]) => (
    <HeaderOptionFilter
      label={label}
      value={state[key]}
      options={options}
      onChange={(value) => set(key, value)}
      {...TEXT}
    />
  );
  return {
    code: (
      <ColumnFilterButton
        label={T.colCode}
        placeholder={P.filterSearch}
        value={state.code}
        onChange={(value) => set("code", value)}
      />
    ),
    name: (
      <ColumnFilterButton
        label={T.colName}
        placeholder={P.filterSearch}
        value={state.name}
        onChange={(value) => set("name", value)}
      />
    ),
    shape: choice("shape", T.colShape, facets.shapes),
    materials: choice("material", T.colMaterials, facets.materials),
    status: choice("status", T.colStatus, STATUS_OPTIONS),
  };
}

/** Thanh công cụ bảng loại sản phẩm in theo mẫu trang Sản phẩm: tìm, "Bộ lọc" (trạng thái, hình dạng, chất liệu), cột. */
export function TypeListToolbar<C extends string>({
  filters,
  facets,
  columns,
  columnLabels,
  allColumns,
}: {
  filters: TypeListFilters;
  facets: { shapes: Option[]; materials: Option[] };
  columns: ColumnVisibility<C>;
  columnLabels: Record<C, string>;
  allColumns: readonly C[];
}) {
  const { state, set, toggle } = filters;
  const panel = (key: "shape" | "material", title: string, options: Option[]) => (
    <ListFilterColumn
      title={title}
      searchPlaceholder={P.filterSearch}
      emptyText={P.filterEmpty}
      options={options}
      isChecked={(value) => state[key] === value}
      onSelect={(value) => toggle(key, value)}
    />
  );
  return (
    <ListToolbar
      search={state.q}
      onSearchChange={(value) => set("q", value)}
      searchPlaceholder={P.typeSearch}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={state.status ? [state.status] : []}
      onToggleStatus={(value) => toggle("status", value)}
      onClearStatuses={() => set("status", null)}
      hasStatusFilter={Boolean(state.status)}
      filterPanel={
        <>
          {panel("shape", T.colShape, facets.shapes)}
          {panel("material", T.colMaterials, facets.materials)}
        </>
      }
      hasPanelFilter={Boolean(state.shape || state.material)}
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
