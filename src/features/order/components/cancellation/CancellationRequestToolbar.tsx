"use client";

import { CANCELLATION_REQUEST_LABELS, CUSTOMER_PERMISSIONS } from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { Checkbox } from "@/components/ui/checkbox";

import { CANCELLATION_QUEUE_COLUMNS, CANCELLATION_QUEUE_LABELS } from "./columns";
import { FILTER_LABELS, reasonLabel, STATUS_OPTIONS, statusLabel } from "./queue-columns";
import { DEFAULT_REQUEST_STATUS } from "./useCancellationFilters";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { CancellationQueueColumn } from "./columns";
import type { CancellationFilters, RequestStatus } from "./useCancellationFilters";

const L = CANCELLATION_REQUEST_LABELS;

/**
 * Toolbar kiểu Vercel: ô tìm kéo dài, hàng chip (Bộ lọc trạng thái, Ẩn hiện cột, Trạng thái, Search trong cột, Cột hiển
 * thị), Đặt lại.
 */
export function CancellationRequestToolbar({
  filters,
  columns,
}: {
  filters: CancellationFilters;
  columns: ColumnVisibility<CancellationQueueColumn>;
}) {
  // Ô chọn khách tra danh mục khách — chỉ khi đọc được (UI-only, BE kiểm lại); `customerId` trên URL vẫn được gửi
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  return (
    <ListToolbar<RequestStatus, never, CancellationQueueColumn>
      {...columnToolbarProps(columns, CANCELLATION_QUEUE_LABELS, CANCELLATION_QUEUE_COLUMNS)}
      controlsIn="summary"
      search={filters.q}
      onSearchChange={filters.setQ}
      searchPlaceholder={L.list.search}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={filters.status ? [filters.status] : []}
      // BE nhận MỘT trạng thái: tick là chọn một, tick lại = "Tất cả"; "Xoá lọc" về mặc định (Tất cả)
      onToggleStatus={(value) => filters.setStatus(filters.status === value ? "ALL" : value)}
      onClearStatuses={() => filters.setStatus(DEFAULT_REQUEST_STATUS)}
      hasStatusFilter={filters.statusChanged}
      facets={
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex items-center gap-2 text-xs" title={RESPONSIBLE_TO_ME_LABELS.hint}>
            <Checkbox
              checked={filters.responsibleToMe}
              onCheckedChange={(checked) => filters.setResponsibleToMe(checked === true)}
            />
            {RESPONSIBLE_TO_ME_LABELS.label}
          </label>
          {canPickCustomer && (
            <div className="w-full sm:w-72">
              <CustomerPicker
                mode="filter"
                idPrefix="cancellation-customer"
                value={filters.customerId}
                onChange={filters.setCustomerId}
              />
            </div>
          )}
        </div>
      }
      summaryItems={[
        {
          label: L.list.statusFilter,
          value: filters.status ? statusLabel(filters.status) : L.list.statusAll,
          active: filters.statusChanged,
          onClear: () => filters.setStatus(DEFAULT_REQUEST_STATUS),
        },
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          // Mặc định của trang (tắt) không phải bộ lọc; bỏ chip = về mặc định
          active: filters.responsibleToMeChanged,
          onClear: filters.resetResponsibleToMe,
        },
        {
          label: L.list.customerFilter,
          value: L.list.customerPicked,
          active: filters.customerId !== "",
          onClear: () => filters.setCustomerId(""),
        },
        filters.columns.summaryItem(FILTER_LABELS, { crReason: reasonLabel }),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={!filters.active && !columns.hasColumnConfig}
    />
  );
}
