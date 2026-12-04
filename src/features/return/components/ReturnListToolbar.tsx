"use client";

import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import { RETURN_LABELS } from "@/constants/labels-return";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import { RETURN_LIST_COLUMN_LABELS, RETURN_LIST_COLUMNS } from "./return-columns";
import { CHANNEL_OPTIONS, FILTER_LABELS, labelOf, REASON_OPTIONS } from "./return-table-config";

import type { ColumnTextFilters } from "@/hooks/use-column-text-filters";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ReturnFilterKey } from "../list-filters";
import type { ReturnListColumn } from "./return-columns";
import type { ReturnFilterStatus, ReturnStatusFilter } from "./useReturnStatusFilter";

const L = RETURN_LABELS;
const MINE_OPTIONS = [{ value: "mine", label: RESPONSIBLE_TO_ME_LABELS.toggle }];

/**
 * Toolbar kiểu Vercel của hàng đợi trả hàng (backoffice-erp-ui A2–A4): ô tìm (BE `search`: số RMA / mã đơn) kéo dài;
 * trạng thái chọn nhanh trên thanh; "Bộ lọc" có cột "Phạm vi" (Khách của tôi) — lọc hai trạng thái không đặt công tắc
 * rời trên thanh (data-table-mode-a §2). Chỉ chip của nhóm đang bật.
 */
export function ReturnListToolbar({
  search,
  onSearchChange,
  filters,
  status,
  onStatusChange,
  columns,
  onResetAll,
  responsibleToMe,
  responsibleToMeChanged,
  onResponsibleToMeChange,
  onResponsibleToMeReset,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  filters: ColumnTextFilters<ReturnFilterKey>;
  status: ReturnStatusFilter;
  /** Đổi trạng thái → về trang đầu. */
  onStatusChange: () => void;
  columns: ColumnVisibility<ReturnListColumn>;
  onResetAll: () => void;
  /** Q-8 "Khách của tôi" (cờ URL `responsibleToMe`). */
  responsibleToMe: boolean;
  /** "Khách của tôi" lệch mặc định của hồ sơ (mặc định không phải bộ lọc — không bật "Đặt lại"). */
  responsibleToMeChanged: boolean;
  onResponsibleToMeChange: (next: boolean) => void;
  /** Về mặc định của hồ sơ. */
  onResponsibleToMeReset: () => void;
}) {
  return (
    <ListToolbar<ReturnFilterStatus, never, ReturnListColumn>
      {...columnToolbarProps(columns, RETURN_LIST_COLUMN_LABELS, RETURN_LIST_COLUMNS)}
      controlsIn="summary"
      search={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={status.options}
      selectedStatuses={[...status.selected]}
      onToggleStatus={(value) => {
        status.toggle(value);
        onStatusChange();
      }}
      onClearStatuses={() => {
        status.clear();
        onStatusChange();
      }}
      hasStatusFilter={status.active}
      filterPanel={
        <ListFilterColumn
          title={L.scopeTitle}
          searchPlaceholder={L.headerFilter.optionSearch}
          emptyText={L.headerFilter.empty}
          options={MINE_OPTIONS}
          isChecked={() => responsibleToMe}
          onSelect={() => onResponsibleToMeChange(!responsibleToMe)}
        />
      }
      hasPanelFilter={responsibleToMeChanged}
      onClearPanelFilters={onResponsibleToMeReset}
      summaryItems={[
        {
          label: L.statusFilter,
          value: status.active
            ? status.options
                .filter((option) => status.selected.includes(option.value))
                .map((option) => option.label)
                .join(", ")
            : status.openTab
              ? L.tabs.open
              : L.statusAll,
          active: status.active,
          onClear: () => {
            status.clear();
            onStatusChange();
          },
        },
        filters.summaryItem(FILTER_LABELS, {
          rtReason: labelOf(REASON_OPTIONS),
          rtChannel: labelOf(CHANNEL_OPTIONS),
        }),
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          active: responsibleToMeChanged,
          onClear: onResponsibleToMeReset,
        },
        columnSummaryItem(columns),
        // Chỉ chip của nhóm đang bật (data-table-mode-a §3) — thanh kiểu Vercel vẽ mọi item truyền vào
      ].filter((item) => item.active)}
      onResetAll={onResetAll}
      resetDisabled={
        !search &&
        !status.active &&
        !filters.active &&
        !responsibleToMeChanged &&
        !columns.hasColumnConfig
      }
    />
  );
}
