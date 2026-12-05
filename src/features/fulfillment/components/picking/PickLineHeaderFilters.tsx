"use client";

import { PICK_LINE_LABELS, UI_LABELS } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { filterPickLines, openLinesFirst } from "@/features/fulfillment/pick-line-selectors";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import { usePickLineFilters } from "./usePickLineFilters";

import type { PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";

const L = PICK_LINE_LABELS;
const COL = L.column;
const F = L.filter;

const optionsOf = (values: readonly string[], label: (value: string) => string = (v) => v) =>
  [...new Set(values)].sort().map((value) => ({ value, label: label(value) }));

/**
 * Lọc trên header bảng dòng lấy hàng (data-table-mode-a §4.1): Vị trí / LPN gõ chữ, SKU / Trạng thái chọn nhiều.
 * Trả dòng đã lọc, lọc gắn vào cột (`withHeaderFilters`) và EmptyState "lọc không ra" có nút bỏ lọc — header vẫn hiện.
 */
export function usePickLineHeaderFilters(lines: readonly PickLine[]): {
  rows: PickLine[];
  headerFilters: Record<string, ReactNode>;
  emptyState: ReactNode;
} {
  const f = usePickLineFilters();
  const headerFilters: Record<string, ReactNode> = {
    location: (
      <ColumnFilterButton
        label={COL.location}
        placeholder={F.search(COL.location)}
        value={f.filters.location}
        onChange={f.setLocation}
      />
    ),
    lpn: (
      <ColumnFilterButton
        label={COL.lpn}
        placeholder={F.search(COL.lpn)}
        value={f.filters.lpn}
        onChange={f.setLpn}
      />
    ),
    sku: (
      <HeaderMultiOptionFilter
        label={COL.skuLot}
        values={f.filters.skus}
        options={optionsOf(lines.map((line) => line.sku))}
        onToggle={f.toggleSku}
        onClear={f.clearSkus}
        searchPlaceholder={F.search(COL.skuLot)}
        emptyLabel={F.noOption}
      />
    ),
    status: (
      <HeaderMultiOptionFilter
        label={COL.status}
        values={f.filters.statuses}
        options={optionsOf(
          lines.map((line) => line.status),
          (status) => statusLabelVi(status, "pick") ?? status,
        )}
        onToggle={f.toggleStatus}
        onClear={f.clearStatuses}
        searchPlaceholder={F.search(COL.status)}
        emptyLabel={F.noOption}
      />
    ),
  };
  const emptyState = f.hasFilters ? (
    <EmptyState
      className={IN_TABLE_EMPTY_CLASS}
      title={UI_LABELS.emptyList.noResultsTitle}
      action={
        <Button type="button" variant="outline" size="sm" onClick={f.reset}>
          {UI_LABELS.emptyList.clearFilters}
        </Button>
      }
    />
  ) : null;
  return { rows: openLinesFirst(filterPickLines(lines, f.filters)), headerFilters, emptyState };
}
