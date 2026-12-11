"use client";

import { DRIVER_STATUS_LABELS, DRIVER_STATUSES, UI_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListToolbar } from "@/components/shared/ListToolbar";

import { DRIVER_COLUMN_KEYS, DRIVER_COLUMN_LABELS } from "./constants";

import type { DriverColumn } from "./constants";
import type { DriverListState } from "./useDriverListState";

const L = UI_LABELS.driver;
type Status = (typeof DRIVER_STATUSES)[number];
const STATUS_OPTIONS = DRIVER_STATUSES.map((value) => ({
  value,
  label: DRIVER_STATUS_LABELS[value],
}));

/**
 * Toolbar Mode A: tìm tên / tài khoản / điện thoại, hai nút chọn nhanh trạng thái (BE nhận MỘT trạng thái), "Ẩn hiện
 * cột" và chip của lọc kho / hạng bằng trên header.
 */
export function DriverFilters({
  s,
  warehouseLabel,
}: {
  s: DriverListState;
  /** Nhãn kho đang lọc (tra theo id ở danh mục) — không hiện id (backoffice-erp-ui B17b). */
  warehouseLabel: string;
}) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  return (
    <ListToolbar<Status, string, DriverColumn>
      {...columnToolbarProps(s.columns, DRIVER_COLUMN_LABELS, DRIVER_COLUMN_KEYS)}
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      summaryItems={[
        { label: L.summarySearch, value: s.q, active: s.q !== "", onClear: () => s.setQ("") },
        {
          label: L.statusFilter,
          value: status ? DRIVER_STATUS_LABELS[status] : "",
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
          label: L.licenseFilter,
          value: s.licenseClass ?? "",
          active: Boolean(s.licenseClass),
          onClear: () => s.setLicenseClass(null),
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
