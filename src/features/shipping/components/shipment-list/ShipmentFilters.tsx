"use client";

import { UI_LABELS } from "@/constants";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { useActiveCarriers } from "@/features/shipping/queries";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { COLUMN_LABELS, DEFAULT_COLUMNS, LOCKED_COLUMNS, STATUS_FILTER_OPTIONS } from "./constants";

import type { ShipmentListState } from "./useShipmentListState";

const L = UI_LABELS.shipping.shipments;
type Status = (typeof STATUS_FILTER_OPTIONS)[number]["value"];

// "Thao tác" không nằm trong danh sách ẩn hiện cột (backoffice-erp-ui mục 6)
const COLUMN_OPTIONS = DEFAULT_COLUMNS.filter((c) => c !== "actions").map((c) => ({
  label: COLUMN_LABELS[c] ?? c,
  value: c,
}));

/**
 * Thanh lọc danh sách lô giao (data-table-mode-a): ô tìm theo mã lô + nút "Bộ lọc" (ba cột: kho, hãng, trạng thái — BE nhận
 * MỘT giá trị mỗi nhóm, nên chọn một) + "Ẩn hiện cột". Nhóm đang lọc hiện thành chip. Mặc định chỉ lô chờ xuất.
 */
export function ShipmentFilters({ s }: { s: ShipmentListState }) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  const { data: warehouses = [] } = useWarehouseDirectory();
  const { data: carrierPage } = useActiveCarriers({});
  const warehouseOptions = warehouses
    .filter((warehouse) => warehouse.active || warehouse.warehouseId === s.warehouseId)
    .map((warehouse) => ({
      value: warehouse.warehouseId,
      label: warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name,
    }));
  const carrierOptions = (carrierPage?.items ?? []).map((carrier) => ({
    value: carrier.carrierId,
    label: carrier.name,
  }));
  const warehouseLabel = warehouseOptions.find((o) => o.value === s.warehouseId)?.label;
  const carrierLabel = carrierOptions.find((o) => o.value === s.carrierId)?.label;
  const statusLabel = STATUS_FILTER_OPTIONS.find((o) => o.value === status)?.label;
  return (
    <ListToolbar<Status, string, string>
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={STATUS_FILTER_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      filterPanel={
        <>
          <ListFilterColumn
            title={L.warehouseFilter}
            searchPlaceholder={L.warehouseSearch}
            emptyText={L.warehouseEmpty}
            options={warehouseOptions}
            isChecked={(value) => value === s.warehouseId}
            onSelect={(value) => s.setWarehouseId(value === s.warehouseId ? "" : value)}
          />
          <ListFilterColumn
            title={L.carrierFilter}
            searchPlaceholder={L.carrierSearch}
            emptyText={L.carrierEmpty}
            options={carrierOptions}
            isChecked={(value) => value === s.carrierId}
            onSelect={(value) => s.setCarrierId(value === s.carrierId ? "" : value)}
          />
        </>
      }
      hasPanelFilter={s.warehouseId !== "" || s.carrierId !== ""}
      onClearPanelFilters={() => {
        s.setWarehouseId("");
        s.setCarrierId("");
      }}
      columnOptions={COLUMN_OPTIONS}
      selectedColumns={s.config.visibleColumns}
      defaultColumns={DEFAULT_COLUMNS}
      lockedColumns={LOCKED_COLUMNS}
      visibleColumnCount={s.visibleColumnCount}
      onToggleColumn={s.toggleColumn}
      onResetColumns={s.resetColumns}
      hasColumnConfig={s.hasColumnConfig}
      summaryItems={[
        {
          label: L.summarySearch,
          value: s.q ? `“${s.q}”` : UI_LABELS.common.notEntered,
          active: s.q.trim() !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: L.statusFilter,
          value: statusLabel ?? L.all,
          active: status !== null,
          onClear: () => s.setStatus("ALL"),
        },
        {
          label: L.warehouseFilter,
          value: warehouseLabel ?? (s.warehouseId ? L.selected : L.all),
          active: s.warehouseId !== "",
          onClear: () => s.setWarehouseId(""),
        },
        {
          label: L.carrierFilter,
          value: carrierLabel ?? (s.carrierId ? L.selected : L.all),
          active: s.carrierId !== "",
          onClear: () => s.setCarrierId(""),
        },
      ]}
      onResetAll={s.resetAll}
      resetDisabled={!s.hasFilters && !s.hasColumnConfig}
      controlsIn="summary"
    />
  );
}
