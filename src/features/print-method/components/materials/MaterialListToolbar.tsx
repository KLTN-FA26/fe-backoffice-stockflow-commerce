"use client";

import {
  PRINT_LIST_LABELS as P,
  PRINT_MATERIAL_PAGE_LABELS as M,
  PRINT_MATERIAL_TONE_LABELS,
  PRINT_MATERIAL_TONES,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUSES,
  PRINT_SHAPE_LABELS,
  PRINT_SHAPES,
} from "@/constants";

import {
  columnSummaryItem,
  columnToolbarProps,
  type ColumnVisibility,
} from "@/hooks/use-column-visibility";

import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { MaterialListFilters } from "./useMaterialListFilters";

type Option = { value: string; label: string };
const options = (values: readonly string[], labels: Readonly<Record<string, string>>): Option[] =>
  values.map((value) => ({ value, label: labels[value] ?? value }));
const STATUS_OPTIONS = options(PRINT_METHOD_STATUSES, PRINT_METHOD_STATUS_LABELS);
const SHAPE_OPTIONS = options(PRINT_SHAPES, PRINT_SHAPE_LABELS);
const TONE_OPTIONS = options(PRINT_MATERIAL_TONES, PRINT_MATERIAL_TONE_LABELS);
const TEXT = { searchPlaceholder: P.filterSearch, emptyLabel: P.filterEmpty };

/** Lọc trên header từng cột dữ liệu của bảng chất liệu (cùng khoá URL với "Bộ lọc"). */
export function materialHeaderFilters(filters: MaterialListFilters) {
  const { state, set } = filters;
  const choice = (key: "status" | "shape" | "tone", label: string, list: Option[]) => (
    <HeaderOptionFilter
      label={label}
      value={state[key]}
      options={list}
      onChange={(v) => set(key, v)}
      {...TEXT}
    />
  );
  const text = (key: "code" | "name", label: string) => (
    <ColumnFilterButton
      label={label}
      placeholder={P.filterSearch}
      value={state[key]}
      onChange={(value) => set(key, value)}
    />
  );
  return {
    code: text("code", M.colCode),
    name: text("name", M.colName),
    shape: choice("shape", M.colShape, SHAPE_OPTIONS),
    tone: choice("tone", M.colTone, TONE_OPTIONS),
    status: choice("status", M.colStatus, STATUS_OPTIONS),
  };
}

/** Thanh công cụ bảng chất liệu theo mẫu trang Sản phẩm: tìm, "Bộ lọc" (trạng thái, dùng cho, nền), cột. */
export function MaterialListToolbar<C extends string>({
  filters,
  columns,
  columnLabels,
  allColumns,
}: {
  filters: MaterialListFilters;
  columns: ColumnVisibility<C>;
  columnLabels: Record<C, string>;
  allColumns: readonly C[];
}) {
  const { state, set, toggle } = filters;
  const panel = (key: "shape" | "tone", title: string, list: Option[]) => (
    <ListFilterColumn
      title={title}
      searchPlaceholder={P.filterSearch}
      emptyText={P.filterEmpty}
      options={list}
      isChecked={(value) => state[key] === value}
      onSelect={(value) => toggle(key, value)}
    />
  );
  return (
    <ListToolbar
      search={state.q}
      onSearchChange={(value) => set("q", value)}
      searchPlaceholder={M.search}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={state.status ? [state.status] : []}
      onToggleStatus={(value) => toggle("status", value)}
      onClearStatuses={() => set("status", null)}
      hasStatusFilter={Boolean(state.status)}
      filterPanel={
        <>
          {panel("shape", M.colShape, SHAPE_OPTIONS)}
          {panel("tone", M.colTone, TONE_OPTIONS)}
        </>
      }
      hasPanelFilter={Boolean(state.shape || state.tone)}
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
