"use client";

import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import { ORDER_PROGRESS_LABELS as L } from "@/constants/labels-order-progress";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { ListToolbar } from "@/components/shared/ListToolbar";

import type { ReactNode } from "react";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { OrderProgressFilters } from "../filters";

/**
 * Toolbar kiểu Vercel của "Tiến độ đơn của khách" (backoffice-erp-ui A2–A4): BE không có tham số tìm chữ → không có ô
 * tìm (lọc chữ chỉ thấy trang đang tải sẽ gây hiểu sai). "Khách của tôi" là công tắc trên thanh như danh sách báo giá;
 * khách và đơn bán lọc trên header cột. Chỉ chip của nhóm đang bật; số đợt / đơn là ghi chú dưới thanh.
 */
export function OrderProgressToolbar<C extends string>({
  filters,
  columns,
  labels,
  all,
  note,
  tabs,
}: {
  filters: OrderProgressFilters;
  columns: ColumnVisibility<C>;
  labels: Record<C, string>;
  all: readonly C[];
  note?: ReactNode;
  /** Nhóm đợt giao (`PageTabs inline`) — chỉ lọc chính bảng này nên đứng trên thanh của nó. */
  tabs: ReactNode;
}) {
  return (
    <ListToolbar<never, never, C>
      {...columnToolbarProps(columns, labels, all)}
      controlsIn="summary"
      note={note}
      tools={
        <>
          {tabs}
          <ResponsibleToMeSwitch
            checked={filters.responsibleToMe}
            onCheckedChange={filters.setResponsibleToMe}
          />
        </>
      }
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
