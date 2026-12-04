"use client";

import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { ORDER_PROGRESS_LABELS as L } from "@/constants/labels-order-progress";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { ReactNode } from "react";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { OrderProgressFilters } from "../filters";

const MINE = [{ value: "mine", label: RESPONSIBLE_TO_ME_LABELS.label }];

/**
 * Toolbar kiểu Vercel của "Tiến độ đơn của khách" (backoffice-erp-ui A2–A4): BE không có tham số tìm chữ → không có ô
 * tìm (lọc chữ chỉ thấy trang đang tải sẽ gây hiểu sai). "Bộ lọc" có "Phạm vi" (Khách tôi phụ trách — không còn ô tick rời
 * trên thanh); khách và đơn bán lọc trên header cột. Chỉ chip của nhóm đang bật; số đợt / đơn là ghi chú dưới thanh.
 */
export function OrderProgressToolbar<C extends string>({
  filters,
  columns,
  labels,
  all,
  note,
}: {
  filters: OrderProgressFilters;
  columns: ColumnVisibility<C>;
  labels: Record<C, string>;
  all: readonly C[];
  note?: ReactNode;
}) {
  return (
    <ListToolbar<never, never, C>
      {...columnToolbarProps(columns, labels, all)}
      controlsIn="summary"
      note={note}
      filterPanel={
        <ListFilterColumn
          title={L.filters.scopeTitle}
          searchPlaceholder={L.filters.optionSearch}
          emptyText={L.filters.optionEmpty}
          options={MINE}
          isChecked={() => filters.responsibleToMe}
          onSelect={() => filters.setResponsibleToMe(!filters.responsibleToMe)}
        />
      }
      hasPanelFilter={filters.responsibleToMeChanged}
      onClearPanelFilters={filters.resetResponsibleToMe}
      summaryItems={[
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          // Mặc định của hồ sơ không phải bộ lọc; bỏ chip = về mặc định
          active: filters.responsibleToMeChanged,
          onClear: filters.resetResponsibleToMe,
        },
        {
          label: L.filters.customer,
          value: L.filters.customerPicked,
          active: filters.customerId !== "",
          onClear: () => filters.setCustomerId(""),
        },
        {
          label: L.filters.order,
          value: L.filters.orderPicked,
          active: filters.salesOrderId !== "",
          onClear: () => filters.setSalesOrderId(""),
        },
        columnSummaryItem(columns),
      ].filter((item) => item.active)}
      onResetAll={() => {
        filters.reset();
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && !columns.hasColumnConfig}
    />
  );
}
