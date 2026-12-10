"use client";

import { Warehouse } from "lucide-react";

import { UI_LABELS, VEHICLE_STATUS_LABELS, VEHICLE_STATUSES } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListToolbar, TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import { VEHICLE_COLUMN_KEYS, VEHICLE_COLUMN_LABELS } from "./constants";

import type { VehicleColumn } from "./constants";
import type { VehicleListState } from "./useVehicleListState";

const L = UI_LABELS.vehicle;
type Status = (typeof VEHICLE_STATUSES)[number];
const STATUS_OPTIONS = VEHICLE_STATUSES.map((value) => ({
  value,
  label: VEHICLE_STATUS_LABELS[value],
}));

/**
 * Toolbar Mode A: tìm biển số, ba nút chọn nhanh trạng thái (BE nhận MỘT trạng thái), "Ẩn hiện cột", nút bật khối
 * "Kho nào có xe nào" (không hiện mặc định — data-table-mode-a §1) và chip của lọc kho / loại xe trên header.
 */
export function VehicleFilters({
  s,
  warehouseLabel,
  typeLabel,
}: {
  s: VehicleListState;
  /** Nhãn kho / loại xe đang lọc (tra theo id ở danh mục) — không hiện id (backoffice-erp-ui B17b). */
  warehouseLabel: string;
  typeLabel: string;
}) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  return (
    <ListToolbar<Status, string, VehicleColumn>
      {...columnToolbarProps(s.columns, VEHICLE_COLUMN_LABELS, VEHICLE_COLUMN_KEYS)}
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      actions={
        <Button
          type="button"
          variant="outline"
          className={TOOLBAR_ACTION_CLASS}
          aria-pressed={s.config.showFleet}
          onClick={s.toggleFleet}
        >
          <Warehouse className="text-dot-info size-3.5" aria-hidden />
          {s.config.showFleet ? L.fleet.toggleHide : L.fleet.toggleShow}
        </Button>
      }
      summaryItems={[
        { label: L.summarySearch, value: s.q, active: s.q !== "", onClear: () => s.setQ("") },
        {
          label: L.statusFilter,
          value: status ? VEHICLE_STATUS_LABELS[status] : "",
          active: status !== null,
          onClear: () => s.setStatus("ALL"),
        },
        {
          label: L.warehouseFilter,
          value: warehouseLabel,
          active: Boolean(s.warehouseId),
          onClear: () => s.setWarehouseId(null),
        },
        {
          label: L.filter.typeChip,
          value: typeLabel,
          active: Boolean(s.vehicleTypeId),
          onClear: () => s.setVehicleTypeId(null),
        },
        columnSummaryItem(s.columns),
      ]}
      onResetAll={() => {
        s.clearFilters();
        s.columns.reset();
      }}
      resetDisabled={!s.hasFilters && !s.columns.hasColumnConfig}
    />
  );
}
