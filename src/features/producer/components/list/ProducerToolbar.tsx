"use client";

import { PRODUCER_STATUS_LABELS, PRODUCTION_LABELS } from "@/constants";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { PRODUCER_COLUMN_KEYS, PRODUCER_COLUMN_LABELS, PRODUCER_STATUS_OPTIONS } from "./columns";

import type { ProducerStatus } from "@/constants";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ProducerColumn } from "./columns";
import type { ProducerListState } from "./useProducerListState";

const L = PRODUCTION_LABELS.producer;

/**
 * Thanh tìm + cấu hình kiểu Vercel (backoffice-erp-ui A2–A4): hàng tìm chỉ có ô tìm; nút "Bộ lọc" (cột Trạng thái — BE
 * nhận MỘT trạng thái, bấm lại để bỏ) và "Ẩn hiện cột" ở đầu thanh cấu hình; chỉ chip của nhóm đang bật.
 */
export function ProducerToolbar({
  s,
  columns,
}: {
  s: ProducerListState;
  columns: ColumnVisibility<ProducerColumn>;
}) {
  const toggleStatus = (value: ProducerStatus) => s.setStatus(s.status === value ? null : value);
  return (
    <ListToolbar<ProducerStatus, never, ProducerColumn>
      {...columnToolbarProps(columns, PRODUCER_COLUMN_LABELS, PRODUCER_COLUMN_KEYS)}
      controlsIn="summary"
      statusInHeader
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={PRODUCER_STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={toggleStatus}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={s.status !== null}
      filterPanel={
        <ListFilterColumn
          title={L.statusFilter}
          searchPlaceholder={L.optionSearch}
          emptyText={L.optionEmpty}
          options={PRODUCER_STATUS_OPTIONS}
          isChecked={(value) => value === s.status}
          onSelect={toggleStatus}
        />
      }
      summaryItems={[
        {
          label: L.summarySearch,
          value: `“${s.q}”`,
          active: s.q.trim() !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: L.statusFilter,
          value: s.status ? PRODUCER_STATUS_LABELS[s.status] : L.all,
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
