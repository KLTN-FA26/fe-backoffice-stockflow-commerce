"use client";

import { DELIVERY_FAILURE_LABELS } from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListToolbar, ToolbarSwitch } from "@/components/shared/ListToolbar";
import { Checkbox } from "@/components/ui/checkbox";

import { DELIVERY_FAILURE_COLUMN_LABELS, DELIVERY_FAILURE_COLUMNS } from "./columns";
import { FILTER_LABELS, STATUS_OPTIONS, reasonLabel } from "./useDeliveryFailureFilters";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { DeliveryFailureColumn } from "./columns";
import type { CaseStatus, DeliveryFailureFilters } from "./useDeliveryFailureFilters";

const L = DELIVERY_FAILURE_LABELS;

/**
 * Toolbar kiểu Vercel: ô tìm, hàng chip (Bộ lọc trạng thái, "Quá hạn trả lời" — lọc hai trạng thái nên là `ToolbarSwitch`
 * theo data-table-mode-a §2 —, Ẩn hiện cột, chip cấu hình), Đặt lại.
 */
export function DeliveryFailureToolbar({
  filters,
  columns,
}: {
  filters: DeliveryFailureFilters;
  columns: ColumnVisibility<DeliveryFailureColumn>;
}) {
  return (
    <ListToolbar<CaseStatus, never, DeliveryFailureColumn>
      {...columnToolbarProps(columns, DELIVERY_FAILURE_COLUMN_LABELS, DELIVERY_FAILURE_COLUMNS)}
      controlsIn="summary"
      search={filters.q}
      onSearchChange={filters.setQ}
      searchPlaceholder={L.list.search}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={filters.status ? [filters.status] : []}
      // BE nhận MỘT trạng thái: tick là chọn một, tick lại = "Tất cả"
      onToggleStatus={(value) => filters.setStatus(filters.status === value ? null : value)}
      onClearStatuses={() => filters.setStatus(null)}
      hasStatusFilter={filters.status !== null}
      tools={
        <ToolbarSwitch
          label={L.list.overdue}
          checked={filters.overdue}
          onCheckedChange={filters.setOverdue}
        />
      }
      facets={
        <label className="flex items-center gap-2 text-xs" title={RESPONSIBLE_TO_ME_LABELS.hint}>
          <Checkbox
            checked={filters.responsibleToMe}
            onCheckedChange={(checked) => filters.setResponsibleToMe(checked === true)}
          />
          {RESPONSIBLE_TO_ME_LABELS.label}
        </label>
      }
      summaryItems={[
        {
          label: L.list.statusFilter,
          value: filters.status ? L.statusLabels[filters.status] : L.list.statusAll,
          active: filters.statusChanged,
          onClear: () => filters.setStatus(null),
        },
        {
          label: L.list.overdueChip,
          value: L.list.overdueOnly,
          active: filters.overdue,
          onClear: () => filters.setOverdue(false),
        },
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          active: filters.responsibleToMeChanged,
          onClear: filters.resetResponsibleToMe,
        },
        filters.columns.summaryItem(FILTER_LABELS, { dfReason: reasonLabel }),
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
