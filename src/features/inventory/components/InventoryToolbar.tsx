"use client";

import {
  INVENTORY_LABELS,
  STOCK_MOVEMENT_LABELS,
  STOCK_MOVEMENT_TYPES,
} from "@/constants/inventory";
import { UI_LABELS } from "@/constants";
import { STOCK_ADJUSTMENT_STATUSES } from "@/constants/statuses";
import { statusLabelVi } from "@/lib/status-map";
import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { ReactNode } from "react";
import type { ListOption, ListSummaryItem } from "@/components/shared/ListToolbar";
import type { InventoryColumnsState } from "../use-inventory-columns";
import type { useInventoryListFilters } from "../use-list-filters";

type ListState = ReturnType<typeof useInventoryListFilters>;
type Mode = "adjustment" | "movement";

const L = INVENTORY_LABELS;
const STATUS_OPTIONS = STOCK_ADJUSTMENT_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "stock") ?? value,
}));
const TYPE_OPTIONS = STOCK_MOVEMENT_TYPES.map((value) => ({
  value,
  label: STOCK_MOVEMENT_LABELS[value],
}));

/** Lọc một giá trị (BE nhận MỘT trạng thái / loại) — trạng thái phiếu hoặc loại biến động tuỳ trang. */
function facetOf(state: ListState, mode: Mode) {
  const { filters, setFilters } = state;
  return mode === "adjustment"
    ? {
        title: L.status,
        options: STATUS_OPTIONS,
        value: filters.status,
        set: (value: string | null) =>
          void setFilters({ status: STOCK_ADJUSTMENT_STATUSES.find((s) => s === value) ?? null }),
      }
    : {
        title: L.movementType,
        options: TYPE_OPTIONS,
        value: filters.type,
        set: (value: string | null) =>
          void setFilters({ type: STOCK_MOVEMENT_TYPES.find((t) => t === value) ?? null }),
      };
}

/**
 * Nút lọc trên header bảng (backoffice-erp-ui A5) — cùng khoá URL với bảng "Bộ lọc". Vị trí khớp đúng mã ở cả nguồn lẫn
 * đích của sổ kho nên gắn lên cả hai cột; ô tìm chính (SKU) không bị ghi đè.
 */
export function inventoryHeaderFilters(
  state: ListState,
  mode: Mode,
): Partial<Record<string, ReactNode>> {
  const facet = facetOf(state, mode);
  const location = (
    <ColumnFilterButton
      label={L.location}
      value={state.filters.location}
      placeholder={L.locationFilter}
      onChange={(location) => void state.setFilters({ location })}
    />
  );
  const option = (
    <HeaderOptionFilter
      label={facet.title}
      value={facet.value}
      options={facet.options}
      onChange={facet.set}
      searchPlaceholder={L.optionSearch}
      emptyLabel={L.optionEmpty}
    />
  );
  return mode === "adjustment"
    ? { location, status: option }
    : { fromLocation: location, toLocation: location, type: option };
}

/**
 * Toolbar hai trang kho (style Vercel, backoffice-erp-ui A2–A4): hàng tìm kiếm chỉ còn ô SKU; "Bộ lọc" + "Ẩn hiện cột"
 * ở thanh cấu hình. Bộ lọc vẫn trên URL, cột đang hiện ở `usePageConfig`.
 */
export function InventoryToolbar({
  state,
  mode,
  columnOptions,
  columns,
}: {
  state: ListState;
  mode: Mode;
  columnOptions: ListOption<string>[];
  columns: InventoryColumnsState;
}) {
  const { filters } = state;
  const facet = facetOf(state, mode);
  const facetLabel = facet.options.find((o) => o.value === facet.value)?.label;
  const summary: ListSummaryItem[] = [
    {
      label: L.sku,
      value: filters.sku || UI_LABELS.common.notEntered,
      active: Boolean(filters.sku),
      onClear: () => void state.setFilters({ sku: "" }),
    },
    {
      label: L.location,
      value: filters.location || L.all,
      active: Boolean(filters.location),
      onClear: () => void state.setFilters({ location: "" }),
    },
    {
      label: facet.title,
      value: facetLabel ?? facet.value ?? L.all,
      active: facet.value !== null,
      onClear: () => facet.set(null),
    },
    {
      label: L.summaryColumns,
      value: `${columns.visible.length}/${columnOptions.length}`,
      active: columns.hasColumnConfig,
      onClear: columns.reset,
    },
  ];

  return (
    <ListToolbar<string, string, string>
      search={filters.sku}
      onSearchChange={(sku) => void state.setFilters({ sku })}
      searchPlaceholder={`${L.sku}…`}
      filterPanel={
        <ListFilterColumn
          title={facet.title}
          searchPlaceholder={L.optionSearch}
          emptyText={L.optionEmpty}
          options={facet.options}
          isChecked={(value) => value === facet.value}
          onSelect={(value) => facet.set(value === facet.value ? null : value)}
        />
      }
      hasPanelFilter={facet.value !== null}
      onClearPanelFilters={() => facet.set(null)}
      columnOptions={columnOptions}
      selectedColumns={columns.visible}
      defaultColumns={columns.defaults}
      lockedColumns={columns.locked}
      visibleColumnCount={columns.visible.length}
      onToggleColumn={columns.toggle}
      onResetColumns={columns.reset}
      hasColumnConfig={columns.hasColumnConfig}
      summaryItems={summary}
      onResetAll={() => {
        void state.reset();
        columns.reset();
      }}
      resetDisabled={!state.hasFilters && !columns.hasColumnConfig}
      controlsIn="summary"
    />
  );
}
