"use client";

import {
  RETURN_CHANNEL_LABELS,
  RETURN_LABELS,
  RETURN_REASON_LABELS,
} from "@/constants/labels-return";
import { RETURN_CHANNELS, RETURN_REASONS, RETURN_STORAGE_KEYS } from "@/constants/returns";
import { useColumnTextFilters } from "@/hooks/use-column-text-filters";
import { useColumnVisibility } from "@/hooks/use-column-visibility";

import {
  HeaderMultiOptionFilter,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";

import { RETURN_FILTER_KEYS } from "../list-filters";

import {
  RETURN_ACTIONS_COLUMN,
  RETURN_COLUMNS,
  RETURN_LIST_COLUMNS,
  RETURN_LIST_DEFAULTS,
  RETURN_LIST_LOCKED,
  VAT_ADJUSTMENT_COLUMNS,
} from "./return-columns";

import type { ColumnTextFilters } from "@/hooks/use-column-text-filters";
import type { ReactNode } from "react";
import type { ReturnFilterKey } from "../list-filters";
import type { ReturnListColumn } from "./return-columns";
import type { ReturnStatusFilter } from "./useReturnStatusFilter";

const L = RETURN_LABELS;
const H = L.headerFilter;

export const FILTER_LABELS: Record<ReturnFilterKey, string> = {
  rtReason: L.columns.reason,
  rtChannel: L.columns.channel,
};
export const REASON_OPTIONS = RETURN_REASONS.map((value) => ({
  value,
  label: RETURN_REASON_LABELS[value],
}));
export const CHANNEL_OPTIONS = RETURN_CHANNELS.map((value) => ({
  value,
  label: RETURN_CHANNEL_LABELS[value],
}));
export const labelOf = (options: readonly { value: string; label: string }[]) => (code: string) =>
  options.find((option) => option.value === code)?.label ?? code;

/**
 * Nút lọc trên header cột Lý do và Nguồn (chọn một mã; chỉ xét trang đang xem) và Trạng thái (chọn nhiều — BE nhận
 * `status` lặp; cùng state URL với nút chọn nhanh trên thanh).
 */
export function returnHeaderFilters(
  columns: ColumnTextFilters<ReturnFilterKey>,
  status: ReturnStatusFilter,
  onStatusChange: () => void,
): Partial<Record<ReturnListColumn, ReactNode>> {
  const { values, set } = columns;
  return {
    status: (
      <HeaderMultiOptionFilter
        label={L.columns.status.toLocaleLowerCase("vi")}
        values={status.selected}
        options={status.options}
        onToggle={(value) => {
          const option = status.options.find((o) => o.value === value);
          if (!option) return;
          status.toggle(option.value);
          onStatusChange();
        }}
        onClear={() => {
          status.clear();
          onStatusChange();
        }}
        searchPlaceholder={H.statusSearch}
        emptyLabel={H.empty}
      />
    ),
    reason: (
      <HeaderOptionFilter
        label={L.columns.reason.toLocaleLowerCase("vi")}
        value={values.rtReason || null}
        options={REASON_OPTIONS}
        onChange={(value) => set("rtReason", value ?? "")}
        searchPlaceholder={H.reasonSearch}
        emptyLabel={H.empty}
      />
    ),
    channel: (
      <HeaderOptionFilter
        label={L.columns.channel.toLocaleLowerCase("vi")}
        value={values.rtChannel || null}
        options={CHANNEL_OPTIONS}
        onChange={(value) => set("rtChannel", value ?? "")}
        searchPlaceholder={H.channelSearch}
        emptyLabel={H.empty}
      />
    ),
  };
}

/**
 * Cột của bảng theo tab (Kế toán có cột Hoá đơn luôn hiện; cột Thao tác luôn hiện) + cột đang bật (localStorage) + lọc header cột Lý do / Nguồn
 * (URL). BE không có tham số lý do / nguồn → lọc trên trang đang xem, không gọi lại API.
 */
export function useReturnTableConfig(
  vatTab: boolean,
  status: ReturnStatusFilter,
  onStatusChange: () => void,
) {
  const headerFilters = useColumnTextFilters(RETURN_FILTER_KEYS);
  const columnState = useColumnVisibility(RETURN_STORAGE_KEYS.listColumns, RETURN_LIST_COLUMNS, {
    locked: RETURN_LIST_LOCKED,
    defaults: RETURN_LIST_DEFAULTS,
    added: ["customer"],
  });
  const columns = withHeaderFilters(
    [
      ...(vatTab ? VAT_ADJUSTMENT_COLUMNS : RETURN_COLUMNS).filter(
        (column) =>
          column.key === "invoice" || columnState.visible.some((key) => key === column.key),
      ),
      RETURN_ACTIONS_COLUMN,
    ],
    returnHeaderFilters(headerFilters, status, onStatusChange),
  );
  return { headerFilters, columnState, columns };
}
