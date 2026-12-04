"use client";

import {
  CYCLE_COUNT_COLUMNS as C,
  CYCLE_COUNT_LABELS,
  CYCLE_COUNT_STATUSES,
  CYCLE_COUNT_TRIGGER_LABELS,
  CYCLE_COUNT_TRIGGERS,
} from "@/constants/cycle-count";

import { statusLabelVi } from "@/lib/status-map";

import {
  ColumnFilterButton,
  HeaderDateRangeFilter,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import type { ReactNode } from "react";
import type { useCycleCountFilters } from "../use-cycle-count-filters";

const L = CYCLE_COUNT_LABELS;
export const MINE = "mine";

export const cycleCountStatusLabel = (status: (typeof CYCLE_COUNT_STATUSES)[number]) =>
  statusLabelVi(status, "stock") ?? status;
export const CYCLE_COUNT_STATUS_OPTIONS = CYCLE_COUNT_STATUSES.map((value) => ({
  value,
  label: cycleCountStatusLabel(value),
}));
export const CYCLE_COUNT_TRIGGER_OPTIONS = CYCLE_COUNT_TRIGGERS.map((value) => ({
  value,
  label: CYCLE_COUNT_TRIGGER_LABELS[value],
}));

/**
 * Lọc trên header cột (backoffice-erp-ui A5): Trạng thái chọn một (BE `status`); Mã phiếu (gõ), Nguồn phiếu (chọn một),
 * Ngày kiểm (từ – đến) BE không có tham số → lọc trên trang đang xem, caption ghi rõ phạm vi.
 */
export function cycleCountHeaderFilters(
  state: ReturnType<typeof useCycleCountFilters>,
): Partial<Record<string, ReactNode>> {
  const { code, trigger, from, to } = state.pageFilters;
  return {
    [C.NUMBER]: (
      <ColumnFilterButton
        label={L.number}
        value={code}
        placeholder={L.columnSearch(L.number)}
        onChange={state.setCode}
      />
    ),
    [C.STATUS]: (
      <HeaderOptionFilter
        label={L.status}
        value={state.status}
        options={CYCLE_COUNT_STATUS_OPTIONS}
        onChange={(value) =>
          void state.setStatus(CYCLE_COUNT_STATUSES.find((status) => status === value) ?? null)
        }
        searchPlaceholder={L.statusSearch}
        emptyLabel={L.statusEmpty}
      />
    ),
    // Chọn một: "Của tôi" = phiếu giao cho người đang đăng nhập (BE `assignedUserId`)
    [C.ASSIGNEE]: (
      <HeaderOptionFilter
        label={L.counter}
        value={state.mine ? MINE : null}
        options={[{ value: MINE, label: L.mine }]}
        onChange={(value) => void state.setMine(value === MINE)}
        searchPlaceholder={L.columnSearch(L.counter)}
        emptyLabel={L.counterEmpty}
      />
    ),
    [C.TRIGGER]: (
      <HeaderOptionFilter
        label={L.trigger}
        value={trigger}
        options={CYCLE_COUNT_TRIGGER_OPTIONS}
        onChange={(value) =>
          void state.setTrigger(CYCLE_COUNT_TRIGGERS.find((item) => item === value) ?? null)
        }
        searchPlaceholder={L.triggerSearch}
        emptyLabel={L.triggerEmpty}
      />
    ),
    [C.PLANNED_DATE]: (
      <HeaderDateRangeFilter
        label={L.plannedDate}
        from={from}
        to={to}
        onChange={(range) => void state.setRange(range)}
      />
    ),
  };
}
