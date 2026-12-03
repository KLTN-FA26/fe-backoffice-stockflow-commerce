"use client";

import { CARRIER_STATUSES, UI_LABELS } from "@/constants";
import { ListToolbar } from "@/components/shared/ListToolbar";

import type { CarrierListState } from "./useCarrierListState";

const C = UI_LABELS.shipping.waybill.carriers;
type Status = (typeof CARRIER_STATUSES)[number];
const STATUS_OPTIONS = CARRIER_STATUSES.map((value) => ({ value, label: C.status[value] }));

/**
 * Toolbar danh mục hãng (data-table-mode-a): ô tìm theo mã / tên và hai nút chọn nhanh "Đang dùng | Ngừng dùng" (BE nhận
 * MỘT trạng thái nên bấm lại nút đang chọn là bỏ lọc) — như danh sách Loại xe. "Tạo mới" nằm trên thanh breadcrumb.
 */
export function CarrierFilters({ s }: { s: CarrierListState }) {
  const status: Status | null = s.status === "ALL" ? null : s.status;
  return (
    <ListToolbar<Status, string, string>
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={C.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? "ALL" : value)}
      onClearStatuses={() => s.setStatus("ALL")}
      hasStatusFilter={status !== null}
      summaryItems={[
        {
          label: C.summarySearch,
          value: s.q || UI_LABELS.common.notEntered,
          active: s.q !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: C.statusFilter,
          value: status ? C.status[status] : C.all,
          active: status !== null,
          onClear: () => s.setStatus("ALL"),
        },
      ]}
      onResetAll={s.clearFilters}
      resetDisabled={!s.hasFilters}
    />
  );
}
