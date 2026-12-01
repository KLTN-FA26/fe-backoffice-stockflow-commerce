"use client";

import { UI_LABELS, WAREHOUSE_STATUS_LABELS, WAREHOUSE_STATUSES } from "@/constants";
import { ListToolbar } from "@/components/shared/ListToolbar";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { WarehouseListState } from "./useWarehouseListState";

const L = UI_LABELS.warehouseMap;
type Status = (typeof WAREHOUSE_STATUSES)[number];
export const WAREHOUSE_STATUS_OPTIONS = WAREHOUSE_STATUSES.map((value) => ({
  value,
  label: WAREHOUSE_STATUS_LABELS[value],
}));

/**
 * Toolbar danh mục kho kiểu Vercel (backoffice-erp-ui A2–A4): hàng tìm chỉ có ô tìm prefix / tên; "Bộ lọc" (cột
 * Trạng thái — BE nhận MỘT trạng thái nên chọn một) ở thanh cấu hình. Nút tạo kho nằm trên thanh breadcrumb.
 */
export function WarehouseFilters({ s }: { s: WarehouseListState }) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  const summaryItems: ListSummaryItem[] = [
    // Viên tìm kiếm / lọc cột chỉ hiện khi đang dùng
    ...(s.q.trim()
      ? [{ label: L.summarySearch, value: `“${s.q}”`, active: true, onClear: () => s.setQ("") }]
      : []),
    {
      label: L.statusFilter,
      value: status ? WAREHOUSE_STATUS_LABELS[status] : L.all,
      active: status !== null,
      onClear: () => s.setStatus("ALL"),
    },
    ...(s.pageFiltered
      ? [
          {
            label: L.summaryColumnSearch,
            value: `${L.column.address} “${s.addressQ.trim()}”`,
            active: true,
            onClear: () => s.setAddressQ(""),
          },
        ]
      : []),
  ];
  return (
    <ListToolbar<Status, string, string>
      controlsIn="summary"
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      // Bảng "Bộ lọc": ListToolbar thêm cột Trạng thái
      filterPanel={<></>}
      statusOptions={WAREHOUSE_STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      note={s.pageFiltered ? L.pageScope : undefined}
      summaryItems={summaryItems}
      onResetAll={s.clearFilters}
      resetDisabled={!s.hasFilters}
    />
  );
}
