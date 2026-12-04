"use client";

import { PUT_BACK_LABELS } from "@/constants";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { PUT_BACK_COLUMN_FILTERS } from "./usePutBackListState";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { PutBackColumnFilter, PutBackListState } from "./usePutBackListState";

const P = PUT_BACK_LABELS;
export const PUT_BACK_FILTER_LABELS: Record<PutBackColumnFilter, string> = {
  order: P.column.order,
  lpn: P.column.lpn,
  sku: P.column.sku,
  fromLocation: P.column.fromLocation,
};

/**
 * Toolbar hàng đợi trả về kệ (style Vercel, `ListToolbar controlsIn="summary"`): ô tìm (lọc client); viên "Tìm kiếm
 * chính" / "Tìm trong cột" chỉ hiện khi đang dùng (backoffice-erp-ui A3). Kho là kho của tab theo kho — không có ô chọn kho.
 */
export function PutBackToolbar({ s }: { s: PutBackListState }) {
  const columnSearch = PUT_BACK_COLUMN_FILTERS.filter((key) => s.columnFilters[key].trim()).map(
    (key) => `${PUT_BACK_FILTER_LABELS[key]} “${s.columnFilters[key].trim()}”`,
  );
  const summaryItems: ListSummaryItem[] = [
    ...(s.q
      ? [{ label: P.searchSummary, value: `“${s.q}”`, active: true, onClear: () => s.setQ("") }]
      : []),
    ...(columnSearch.length
      ? [
          {
            label: P.summaryColumnSearch,
            value: columnSearch.join(", "),
            active: true,
            onClear: s.clearColumnFilters,
          },
        ]
      : []),
  ];
  return (
    <ListToolbar
      controlsIn="summary"
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={P.searchPlaceholder}
      summaryItems={summaryItems}
      onResetAll={s.clearFilters}
      resetDisabled={!s.hasFilters}
    />
  );
}
