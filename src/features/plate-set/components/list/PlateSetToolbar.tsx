"use client";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_SET_DISPLAY_STATUS_LABELS } from "@/constants/plate-set";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { PLATE_SET_COLUMN_KEYS, PLATE_SET_COLUMN_LABELS } from "./columns";
import { PLATE_SET_STATUS_OPTIONS } from "./header-filters";

import type { PlateSetDisplayStatus } from "@/constants/plate-set";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { PlateSetColumn } from "./columns";
import type { PlateSetListState } from "./usePlateSetListState";

const L = PLATE_SET_LABELS;
const F = L.filter;

/**
 * Thanh tìm + cấu hình (backoffice-erp-ui A2–A4): ô tìm theo mã hàng (BE `sku`, chứa chuỗi); "Bộ lọc" là trạng thái (BE
 * nhận một giá trị); chip của từng bộ lọc đang bật, kể cả nơi giữ / khách / hạn đặt từ header cột.
 */
export function PlateSetToolbar({
  s,
  columns,
  holderName,
}: {
  s: PlateSetListState;
  columns: ColumnVisibility<PlateSetColumn>;
  holderName: (id: string) => string | undefined;
}) {
  const toggleStatus = (value: PlateSetDisplayStatus) =>
    s.setStatus(s.status === value ? null : value);
  return (
    <ListToolbar<PlateSetDisplayStatus, never, PlateSetColumn>
      {...columnToolbarProps(columns, PLATE_SET_COLUMN_LABELS, PLATE_SET_COLUMN_KEYS)}
      controlsIn="summary"
      statusInHeader
      search={s.sku}
      onSearchChange={s.setSku}
      searchPlaceholder={F.skuPlaceholder}
      statusOptions={PLATE_SET_STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={toggleStatus}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={s.status !== null}
      filterPanel={
        <ListFilterColumn
          title={F.summaryStatus}
          searchPlaceholder={L.optionSearch}
          emptyText={L.optionEmpty}
          options={PLATE_SET_STATUS_OPTIONS}
          isChecked={(value) => value === s.status}
          onSelect={toggleStatus}
        />
      }
      summaryItems={[
        {
          label: F.summarySku,
          value: `“${s.sku}”`,
          active: s.sku.trim() !== "",
          onClear: () => s.setSku(""),
        },
        {
          label: F.summaryStatus,
          value: s.status ? PLATE_SET_DISPLAY_STATUS_LABELS[s.status] : L.all,
          active: s.status !== null,
          onClear: () => s.setStatus(null),
        },
        {
          label: F.summaryHolder,
          value: holderName(s.holderId) ?? F.filtering,
          active: s.holderId !== "",
          onClear: () => s.setHolderId(""),
        },
        {
          label: F.summaryCustomer,
          value: F.filtering,
          active: s.customerId !== "",
          onClear: () => s.setCustomerId(""),
        },
        {
          label: F.summaryExpiring,
          value: F.expiringChip(s.expiring ?? 0),
          active: s.expiring !== null,
          onClear: () => s.setExpiring(null),
        },
        columnSummaryItem(columns),
      ].filter((item) => item.active)}
      onResetAll={() => {
        s.clearFilters();
        columns.reset();
      }}
      resetDisabled={!s.hasFilters && !columns.hasColumnConfig}
    />
  );
}
