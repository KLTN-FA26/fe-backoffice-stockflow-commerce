"use client";

import { UI_LABELS } from "@/constants";
import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { QUEUE_STATUS_VALUES } from "./constants";

import type { ReactNode } from "react";
import type { CartonCheckQueueState } from "./useCartonCheckQueueState";

const L = UI_LABELS.cartonCheck;
const COLUMNS = L.queueColumns;
export const QUEUE_STATUS_OPTIONS = QUEUE_STATUS_VALUES.map((value) => ({
  value,
  label: L.statusFilter[value],
}));

function textFilter(label: string, value: string, onChange: (value: string) => void) {
  return (
    <ColumnFilterButton
      label={label}
      value={value}
      placeholder={L.filters.columnSearch(label)}
      onChange={onChange}
    />
  );
}

/**
 * Lọc trên header cột hàng chờ (backoffice-erp-ui A5): Trạng thái chọn một (BE `status`); Đơn hàng / Người lấy / Người
 * kiểm gõ chữ — BE không có tham số tìm nên lọc trên trang đang xem.
 */
export function queueHeaderFilters(s: CartonCheckQueueState): Partial<Record<string, ReactNode>> {
  return {
    order: textFilter(COLUMNS.order, s.pageFilters.order, s.setOrderQ),
    picker: textFilter(COLUMNS.picker, s.pageFilters.picker, s.setPickerQ),
    starter: textFilter(COLUMNS.starter, s.pageFilters.starter, s.setStarterQ),
    status: (
      <HeaderOptionFilter
        label={COLUMNS.status}
        value={s.status}
        options={QUEUE_STATUS_OPTIONS}
        onChange={(value) => (value ? s.setStatus(value) : s.clearStatus())}
        searchPlaceholder={L.filters.statusSearch}
        emptyLabel={L.filters.statusEmpty}
      />
    ),
  };
}
