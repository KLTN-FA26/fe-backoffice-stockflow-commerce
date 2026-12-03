"use client";

import { UI_LABELS, VEHICLE_TYPE_STATUS_LABELS, VEHICLE_TYPE_STATUSES } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { VEHICLE_TYPE_COLUMN_KEYS, VEHICLE_TYPE_COLUMN_LABELS } from "./constants";

import type { VehicleTypeColumn } from "./constants";
import type { VehicleTypeListState } from "./useVehicleTypeListState";

const L = UI_LABELS.vehicleType;
type Status = (typeof VEHICLE_TYPE_STATUSES)[number];
const STATUS_OPTIONS = VEHICLE_TYPE_STATUSES.map((value) => ({
  value,
  label: VEHICLE_TYPE_STATUS_LABELS[value],
}));

/**
 * Toolbar data-table Mode A: tìm theo mã / tên, hai nút chọn nhanh trạng thái (BE nhận MỘT trạng thái nên là chọn
 * một), "Ẩn hiện cột" và thanh cấu hình. "Tạo mới" nằm trên thanh breadcrumb (backoffice-erp-ui A1).
 */
export function VehicleTypeFilters({ s }: { s: VehicleTypeListState }) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  return (
    <ListToolbar<Status, string, VehicleTypeColumn>
      {...columnToolbarProps(s.columns, VEHICLE_TYPE_COLUMN_LABELS, VEHICLE_TYPE_COLUMN_KEYS)}
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      summaryItems={[
        {
          label: L.summarySearch,
          value: s.q || UI_LABELS.common.notEntered,
          active: s.q !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: L.statusFilter,
          value: status ? VEHICLE_TYPE_STATUS_LABELS[status] : L.all,
          active: status !== null,
          onClear: () => s.setStatus("ALL"),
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
