"use client";

import { WORKSHOP_LABELS as L, WORKSHOP_STATUS_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { WORKSHOP_COLUMN_KEYS, WORKSHOP_COLUMN_LABELS, WORKSHOP_STATUS_OPTIONS } from "./columns";

import type { WorkshopStatus } from "@/constants";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { WorkshopColumn } from "./columns";
import type { WorkshopListState } from "./useWorkshopListState";

/** Thanh tìm + cấu hình (backoffice-erp-ui A2–A4): lọc theo kho và trạng thái, ẩn hiện cột; chip của nhóm đang bật. */
export function WorkshopToolbar({
  s,
  columns,
}: {
  s: WorkshopListState;
  columns: ColumnVisibility<WorkshopColumn>;
}) {
  const toggleStatus = (value: WorkshopStatus) => s.setStatus(s.status === value ? null : value);
  return (
    <ListToolbar<WorkshopStatus, never, WorkshopColumn>
      {...columnToolbarProps(columns, WORKSHOP_COLUMN_LABELS, WORKSHOP_COLUMN_KEYS)}
      controlsIn="summary"
      statusInHeader
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={WORKSHOP_STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={toggleStatus}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={s.status !== null || s.warehouseId !== null}
      filterPanel={
        <>
          <ListFilterColumn
            title={L.warehouseFilter}
            searchPlaceholder={L.optionSearch}
            emptyText={L.optionEmpty}
            options={s.warehouses}
            isChecked={(value) => value === s.warehouseId}
            onSelect={(value) => s.setWarehouseId(value === s.warehouseId ? null : value)}
          />
          <ListFilterColumn
            title={L.statusFilter}
            searchPlaceholder={L.optionSearch}
            emptyText={L.optionEmpty}
            options={WORKSHOP_STATUS_OPTIONS}
            isChecked={(value) => value === s.status}
            onSelect={toggleStatus}
          />
        </>
      }
      summaryItems={[
        {
          label: L.summarySearch,
          value: `“${s.q}”`,
          active: s.q.trim() !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: L.warehouseFilter,
          value: s.warehouses.find((option) => option.value === s.warehouseId)?.label ?? L.all,
          active: s.warehouseId !== null,
          onClear: () => s.setWarehouseId(null),
        },
        {
          label: L.statusFilter,
          value: s.status ? WORKSHOP_STATUS_LABELS[s.status] : L.all,
          active: s.status !== null,
          onClear: () => s.setStatus(null),
        },
        columnSummaryItem(columns),
        // Chỉ chip của nhóm đang bật (data-table-mode-a §3)
      ].filter((item) => item.active)}
      onResetAll={() => {
        s.clearFilters();
        columns.reset();
      }}
      resetDisabled={!s.hasFilters && !columns.hasColumnConfig}
    />
  );
}
