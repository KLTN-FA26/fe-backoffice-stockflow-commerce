"use client";

import { FULFILLMENT_COLUMNS as C, PICK_API_STATUSES, UI_LABELS } from "@/constants";
import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { COLUMN_LABELS } from "./constants";
import { pickStatusLabel } from "./useTaskFilterLabels";

import type { ReactNode } from "react";
import type { TaskListState } from "./useTaskListState";

const F = UI_LABELS.fulfillment.filter;
export const PICK_STATUS_OPTIONS = PICK_API_STATUSES.map((value) => ({
  value,
  label: pickStatusLabel(value),
}));
const label = (key: string) => COLUMN_LABELS[key] ?? key;

/**
 * Lọc trên header cột (backoffice-erp-ui A5): Trạng thái lấy chọn một (BE `status`), Người được gán (BE `assignedUserId`,
 * `useAssigneeHeaderFilter`); Mã task / Đơn hàng gõ chữ — gửi BE `search` (tìm trên toàn bộ danh sách, không chỉ trang đang xem).
 */
export function taskHeaderFilters(
  s: TaskListState,
  assigneeFilter: ReactNode,
): Partial<Record<string, ReactNode>> {
  return {
    [C.TASK]: (
      <ColumnFilterButton
        label={label(C.TASK)}
        value={s.taskQ}
        placeholder={F.columnSearch(label(C.TASK))}
        onChange={s.setTaskQ}
      />
    ),
    [C.ORDER]: (
      <ColumnFilterButton
        label={label(C.ORDER)}
        value={s.orderQ}
        placeholder={F.columnSearch(label(C.ORDER))}
        onChange={s.setOrderQ}
      />
    ),
    [C.PICK_STATUS]: (
      <HeaderOptionFilter
        label={label(C.PICK_STATUS)}
        value={s.status}
        options={PICK_STATUS_OPTIONS}
        onChange={(value) => s.setStatus(PICK_API_STATUSES.find((item) => item === value) ?? null)}
        searchPlaceholder={F.statusSearch}
        emptyLabel={F.statusEmpty}
      />
    ),
    [C.ASSIGNEE]: assigneeFilter,
  };
}
