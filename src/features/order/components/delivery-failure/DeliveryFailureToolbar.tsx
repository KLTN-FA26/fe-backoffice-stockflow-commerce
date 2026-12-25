"use client";

import { DELIVERY_FAILURE_LABELS } from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { DELIVERY_FAILURE_COLUMN_LABELS, DELIVERY_FAILURE_COLUMNS } from "./columns";
import {
  FILTER_LABELS,
  OVERDUE_OPTIONS,
  STATUS_OPTIONS,
  reasonLabel,
} from "./useDeliveryFailureFilters";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { DeliveryFailureColumn } from "./columns";
import type { CaseStatus, DeliveryFailureFilters } from "./useDeliveryFailureFilters";

const L = DELIVERY_FAILURE_LABELS;

/**
 * Toolbar kiểu Vercel (backoffice-erp-ui A2–A4): ô tìm; "Bộ lọc" gồm "Quá hạn" và trạng thái; "Khách của tôi" là công
 * tắc trên thanh như danh sách báo giá; "Quá hạn" cũng lọc được trên header cột Hạn trả lời. Chỉ chip của nhóm đang bật.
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
        <ResponsibleToMeSwitch
          checked={filters.responsibleToMe}
          onCheckedChange={filters.setResponsibleToMe}
        />
      }
      filterPanel={
        <ListFilterColumn
          title={L.list.overdueChip}
          searchPlaceholder={L.list.overdueSearch}
          emptyText={L.list.optionEmpty}
          options={OVERDUE_OPTIONS}
          isChecked={() => filters.overdue}
          onSelect={() => filters.setOverdue(!filters.overdue)}
        />
      }
      hasPanelFilter={filters.overdue}
      onClearPanelFilters={() => filters.setOverdue(false)}
      // Chỉ chip của nhóm đang bật (data-table-mode-a §3) — thanh kiểu Vercel vẽ mọi item truyền vào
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
      ].filter((item) => item.active)}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={!filters.active && !columns.hasColumnConfig}
    />
  );
}
