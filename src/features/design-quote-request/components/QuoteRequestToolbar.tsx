"use client";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import {
  QUOTE_PROJECT_LABELS,
  QUOTE_REQUEST_ADDRESS_LABELS,
} from "@/constants/labels-quote-project";

import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { ListFilterSection, ListToolbar } from "@/components/shared/ListToolbar";

import { QUOTE_REQUEST_READY_LABELS, QUOTE_REQUEST_STATUS_OPTIONS } from "./copy";
import { quoteRequestPageFilterActive } from "./quote-request-header-filters";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { QuoteRequestStatus } from "../types";
import type { QuoteRequestFilters } from "./useQuoteRequestFilters";

const STATUS_OPTIONS = [...QUOTE_REQUEST_STATUS_OPTIONS];

/**
 * Toolbar của hộp yêu cầu báo giá dự án — thanh cấu hình kiểu Vercel (backoffice-erp-ui §3): nút "Bộ lọc" + "Ẩn hiện
 * cột" đầu hàng, viên "Nhãn **Giá trị**", "Đặt lại" bên phải. Bảng "Bộ lọc" có cột Khách hàng và cột Trạng thái (BE nhận
 * MỘT trạng thái: tick là chọn một, tick lại = "Tất cả"). Ô khách là bộ lọc TUỲ CHỌN (L-5): không dấu `*`, không câu
 * luật của form báo giá.
 */
export function QuoteRequestToolbar<C extends string>({
  idPrefix,
  filters,
  columns,
  columnLabels,
  allColumns,
  projectName,
}: {
  idPrefix: string;
  /** Tên dự án của lọc `projectId` (từ dòng đang xem); vắng → "Dự án đã chọn". */
  projectName?: string;
  filters: QuoteRequestFilters;
  columns: ColumnVisibility<C>;
  columnLabels: Record<C, string>;
  allColumns: readonly C[];
}) {
  const statusChanged = filters.statusFilter !== "ALL";
  const statusLabel =
    filters.statusFilter === "ALL"
      ? COPY.statusAll
      : (QUOTE_REQUEST_STATUS_OPTIONS.find((o) => o.value === filters.statusFilter)?.label ??
        COPY.statusAll);
  return (
    <ListToolbar<QuoteRequestStatus, never, C>
      {...columnToolbarProps(columns, columnLabels, allColumns)}
      controlsIn="summary"
      search={filters.q}
      onSearchChange={filters.setQ}
      searchPlaceholder={COPY.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={filters.status ? [filters.status] : []}
      onToggleStatus={(value) => filters.setStatus(filters.status === value ? null : value)}
      onClearStatuses={() => filters.setStatus(null)}
      hasStatusFilter={statusChanged}
      tools={
        <ResponsibleToMeSwitch
          checked={filters.responsibleToMe.value === true}
          onCheckedChange={filters.setResponsibleToMe}
        />
      }
      filterPanel={
        <ListFilterSection title={COPY.columns.customer}>
          <CustomerPicker
            idPrefix={idPrefix}
            value={filters.customerId}
            onChange={filters.setCustomerId}
            mode="filter"
            labelHidden
          />
        </ListFilterSection>
      }
      hasPanelFilter={!!filters.customerId}
      onClearPanelFilters={() => filters.setCustomerId("")}
      summaryItems={[
        {
          label: COPY.statusFilter,
          value: statusLabel,
          active: statusChanged,
          onClear: () => filters.setStatus(null),
        },
        {
          label: COPY.columns.customer,
          value: filters.customerId ? (
            <CustomerName id={filters.customerId} link={false} />
          ) : (
            COPY.statusAll
          ),
          active: !!filters.customerId,
          onClear: () => filters.setCustomerId(""),
        },
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe.value
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          // Mặc định của hồ sơ không phải bộ lọc; bỏ chip = về mặc định
          active: !filters.responsibleToMe.isDefault,
          onClear: filters.resetResponsibleToMe,
        },
        // Hai viên này chỉ có khi lọc đang bật (`ready` / `projectId` rỗng = BE không lọc): không hiện "Thiết kế: Sẵn
        // sàng báo giá" khi chưa lọc gì.
        ...(filters.ready !== null
          ? [
              {
                label: QUOTE_REQUEST_READY_LABELS.chip,
                value:
                  filters.ready === false
                    ? QUOTE_REQUEST_READY_LABELS.waiting
                    : QUOTE_REQUEST_READY_LABELS.ready,
                active: true,
                onClear: () => filters.setReady(null),
              },
            ]
          : []),
        ...(filters.projectId
          ? [
              {
                label: QUOTE_REQUEST_ADDRESS_LABELS.projectFilter,
                value: projectName ?? QUOTE_PROJECT_LABELS.unknownProject,
                active: true,
                onClear: () => filters.setProjectId(""),
              },
            ]
          : []),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={
        !statusChanged &&
        !filters.customerId &&
        !filters.projectId &&
        filters.responsibleToMe.isDefault &&
        filters.ready === null &&
        !quoteRequestPageFilterActive(filters) &&
        !columns.hasColumnConfig
      }
    />
  );
}
