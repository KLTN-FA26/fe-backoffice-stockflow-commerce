"use client";

import { LOAD_PLAN_STATUS_LABELS, LOAD_PLAN_STATUSES, UI_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { LOAD_PLAN_COLUMN_KEYS, LOAD_PLAN_COLUMN_LABELS } from "./constants";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { LoadPlanColumn } from "./constants";
import type { LoadPlanListState } from "./useLoadPlanListState";

const L = UI_LABELS.loadPlan;
type Status = (typeof LOAD_PLAN_STATUSES)[number];
const STATUS_OPTIONS = LOAD_PLAN_STATUSES.map((value) => ({
  value,
  label: LOAD_PLAN_STATUS_LABELS[value],
}));

/**
 * Toolbar data-table Mode A: tìm theo mã kế hoạch, lọc trạng thái và kho (BE nhận MỘT giá trị nên là chọn một; kho là
 * một cột của bảng "Bộ lọc"), ẩn hiện cột. Nút lập kế hoạch nằm trên thanh breadcrumb (backoffice-erp-ui §1).
 */
export function LoadPlanFilters({
  s,
  columns,
}: {
  s: LoadPlanListState;
  columns: ColumnVisibility<LoadPlanColumn>;
}) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  const { data: warehouses = [] } = useWarehouseDirectory();
  const warehouseOptions = warehouses
    .filter((warehouse) => warehouse.active || warehouse.warehouseId === s.warehouseId)
    .map((warehouse) => ({
      value: warehouse.warehouseId,
      label: warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name,
    }));
  const warehouseLabel = warehouseOptions.find((o) => o.value === s.warehouseId)?.label;
  return (
    <ListToolbar<Status, string, LoadPlanColumn>
      {...columnToolbarProps(columns, LOAD_PLAN_COLUMN_LABELS, LOAD_PLAN_COLUMN_KEYS)}
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      filterPanel={
        <ListFilterColumn
          title={L.warehouseFilter}
          searchPlaceholder={L.warehouseSearch}
          emptyText={L.warehouseEmpty}
          options={warehouseOptions}
          isChecked={(value) => value === s.warehouseId}
          onSelect={(value) => s.setWarehouseId(value === s.warehouseId ? "" : value)}
        />
      }
      hasPanelFilter={s.warehouseId !== ""}
      onClearPanelFilters={() => s.setWarehouseId("")}
      summaryItems={[
        {
          label: L.summarySearch,
          value: s.q || UI_LABELS.common.notEntered,
          active: s.q !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: L.statusFilter,
          value: status ? LOAD_PLAN_STATUS_LABELS[status] : L.all,
          active: status !== null,
          onClear: () => s.setStatus("ALL"),
        },
        {
          label: L.warehouseFilter,
          value: warehouseLabel ?? L.all,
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
