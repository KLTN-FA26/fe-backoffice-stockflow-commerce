"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  INVENTORY_LABELS,
  INVENTORY_STORAGE_KEYS,
  STOCK_STATUS_FILTER_VALUES,
  enumLabel,
} from "@/constants/inventory";
import { MOVE_LABELS } from "@/constants/move";

import { useColumnVisibility } from "@/hooks/use-column-visibility";

import { useInventoryListFilters } from "../use-list-filters";
import { buildMovementColumns, movementColumnConfig } from "./inventory-columns";

import type { ListOption, ListSummaryItem } from "@/components/shared/ListToolbar";

const L = INVENTORY_LABELS;

// Mọi dòng đều là MOVE — bỏ cột loại cho bảng gọn
export const RECENT_MOVE_COLUMNS = buildMovementColumns().filter((column) => column.key !== "type");
export const RECENT_MOVE_COLUMN_OPTIONS: ListOption<string>[] = RECENT_MOVE_COLUMNS.map((c) => ({
  value: c.key,
  label: c.header,
}));
const COLUMNS = movementColumnConfig(RECENT_MOVE_COLUMNS);

export const STOCK_STATUS_OPTIONS: ListOption<string>[] = STOCK_STATUS_FILTER_VALUES.map(
  (value) => ({ value, label: enumLabel(L.stockStatusLabel, value) }),
);

/**
 * Bộ lọc của danh sách: LPN (ô tìm chính), SKU / vị trí (header cột) — tham số BE; trạng thái tồn (`?stockStatus=`) lọc
 * trên trang đang xem vì BE không có tham số. Tất cả trên URL; cột đang hiện ở `usePageConfig`.
 */
export function useRecentMoveFilters() {
  const list = useInventoryListFilters(INVENTORY_STORAGE_KEYS.recentMoves);
  const columns = useColumnVisibility(
    INVENTORY_STORAGE_KEYS.recentMoveColumns,
    COLUMNS.keys,
    COLUMNS.options,
  );
  const [lpn, setLpnParam] = useQueryState("lpn", parseAsString.withDefault(""));
  const [status, setStatusParam] = useQueryState(
    "stockStatus",
    parseAsStringLiteral(STOCK_STATUS_FILTER_VALUES),
  );
  const setLpn = (value: string) => {
    void setLpnParam(value || null);
    void list.setPage(1);
  };
  const setStatus = (value: string | null) =>
    void setStatusParam(STOCK_STATUS_FILTER_VALUES.find((s) => s === value) ?? null);
  return {
    ...list,
    columns,
    lpn,
    setLpn,
    status,
    setStatus,
    hasFilters: list.hasFilters || lpn.trim() !== "" || status !== null,
    resetAll: () => {
      void setLpnParam(null);
      void setStatusParam(null);
      void list.reset();
    },
  };
}
export type RecentMoveFilters = ReturnType<typeof useRecentMoveFilters>;

export function recentMoveSummary(state: RecentMoveFilters): ListSummaryItem[] {
  const { sku, location } = state.filters;
  const columnSearch = [
    sku.trim() && `${L.sku} “${sku.trim()}”`,
    location.trim() && `${L.location} “${location.trim()}”`,
  ].filter(Boolean);
  const items: ListSummaryItem[] = [];
  if (state.lpn.trim())
    items.push({
      label: MOVE_LABELS.recentSummarySearch,
      value: `“${state.lpn.trim()}”`,
      active: true,
      onClear: () => state.setLpn(""),
    });
  if (columnSearch.length)
    items.push({
      label: MOVE_LABELS.recentSummaryColumnSearch,
      value: columnSearch.join(", "),
      active: true,
      onClear: () => void state.setFilters({ sku: "", location: "" }),
    });
  if (state.status)
    items.push({
      label: L.status,
      value: enumLabel(L.stockStatusLabel, state.status),
      active: true,
      onClear: () => state.setStatus(null),
    });
  if (state.columns.hasColumnConfig)
    items.push({
      label: L.summaryColumns,
      value: `${state.columns.visibleCount}/${state.columns.total}`,
      active: true,
      onClear: state.columns.reset,
    });
  return items;
}
