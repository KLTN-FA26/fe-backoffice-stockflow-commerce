"use client";

import { UI_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { LOAD_COLUMN_KEYS, LOAD_COLUMN_LABELS, STATUS_FILTER_OPTIONS } from "./constants";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { LoadColumn } from "./constants";
import type { LoadListState } from "./useLoadListState";

const L = UI_LABELS.shipping;
const F = L.shipments;
type Status = (typeof STATUS_FILTER_OPTIONS)[number]["value"];

/**
 * Thanh lọc chuyến xe, cùng kiểu với danh sách lô giao: ô tìm theo mã / biển số, "Bộ lọc" (kho, trạng thái — BE nhận MỘT
 * giá trị mỗi nhóm nên chọn một) và "Ẩn hiện cột".
 */
export function LoadFilters({
  s,
  columns,
}: {
  s: LoadListState;
  columns: ColumnVisibility<LoadColumn>;
}) {
  const status: Status | null =
    STATUS_FILTER_OPTIONS.find((option) => option.value === s.status)?.value ?? null;
  const { data: warehouses = [] } = useWarehouseDirectory();
  const warehouseOptions = warehouses
    .filter((warehouse) => warehouse.active || warehouse.warehouseId === s.warehouseId)
    .map((warehouse) => ({
      value: warehouse.warehouseId,
      label: warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name,
    }));
  const warehouseLabel = warehouseOptions.find((o) => o.value === s.warehouseId)?.label;
  return (
    <ListToolbar<Status, string, LoadColumn>
      {...columnToolbarProps(columns, LOAD_COLUMN_LABELS, LOAD_COLUMN_KEYS)}
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.loads.searchPlaceholder}
      statusOptions={STATUS_FILTER_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={s.status !== "ALL"}
      filterPanel={
        <ListFilterColumn
          title={F.warehouseFilter}
          searchPlaceholder={F.warehouseSearch}
          emptyText={F.warehouseEmpty}
          options={warehouseOptions}
          isChecked={(value) => value === s.warehouseId}
          onSelect={(value) => s.setWarehouseId(value === s.warehouseId ? "" : value)}
        />
      }
      hasPanelFilter={s.warehouseId !== ""}
      onClearPanelFilters={() => s.setWarehouseId("")}
      summaryItems={[
        {
          label: F.summarySearch,
          value: `“${s.q}”`,
          active: s.q.trim() !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: F.statusFilter,
          value: STATUS_FILTER_OPTIONS.find((o) => o.value === s.status)?.label ?? s.status,
          active: s.status !== "ALL",
          onClear: () => s.setStatus("ALL"),
        },
        {
          label: F.warehouseFilter,
          value: warehouseLabel ?? F.selected,
          active: s.warehouseId !== "",
          onClear: () => s.setWarehouseId(""),
        },
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        s.clearFilters();
        columns.reset();
      }}
      resetDisabled={!s.hasFilters && !columns.hasColumnConfig}
    />
  );
}
