import { parseAsString, useQueryState } from "nuqs";

import { PICK_LINE_LIMITS } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { textIncludes } from "@/lib/text-match";
import { useWorkspaceWarehouse } from "@/lib/workspace";
import { usePutBacks } from "@/features/fulfillment/queries";

import type { PutBackRow } from "@/features/fulfillment/types";

export type PutBackEmptyState = "none" | "no-rows-in-warehouse" | "no-match";

/** Lọc chữ trên header từng cột — mỗi cột một khoá URL, không ghi đè ô tìm chính (backoffice-erp-ui A5). */
export const PUT_BACK_COLUMN_FILTERS = ["order", "lpn", "sku", "fromLocation"] as const;
export type PutBackColumnFilter = (typeof PUT_BACK_COLUMN_FILTERS)[number];
const COLUMN_VALUE: Record<PutBackColumnFilter, (row: PutBackRow) => string | null | undefined> = {
  order: (row) => row.orderNumber,
  lpn: (row) => row.lpn,
  sku: (row) => row.sku,
  fromLocation: (row) => row.fromLocationCode,
};

const matches = (row: PutBackRow, needle: string) =>
  [row.orderNumber, row.sku, row.fromLocationCode, row.lpn ?? ""].some((value) =>
    value.toLowerCase().includes(needle),
  );

/**
 * State hàng đợi trả về kệ — kho là kho của tab theo kho (đường dẫn), từ khoá + lọc từng cột trên URL (nuqs). BE trả một trang
 * 200 dòng cũ nhất, không có tìm kiếm: từ khoá lọc ở client trên trang đó (số đơn, SKU, vị trí lấy,
 * LPN, không phân biệt hoa thường); `truncated` khi còn dòng ngoài trang.
 */
export function usePutBackListState(canRead: boolean) {
  const warehouse = useWorkspaceWarehouse().id;
  const [q, setQParam] = useQueryState("q", parseAsString.withDefault(""));
  const needle = useDebouncedValue(q.trim().toLowerCase(), PICK_LINE_LIMITS.searchDebounceMs);
  const query = usePutBacks(warehouse, canRead);
  const [orderQ, setOrderQ] = useQueryState("orderQ", parseAsString.withDefault(""));
  const [lpnQ, setLpnQ] = useQueryState("lpnQ", parseAsString.withDefault(""));
  const [skuQ, setSkuQ] = useQueryState("skuQ", parseAsString.withDefault(""));
  const [locationQ, setLocationQ] = useQueryState("locationQ", parseAsString.withDefault(""));
  const columnFilters: Record<PutBackColumnFilter, string> = {
    order: orderQ,
    lpn: lpnQ,
    sku: skuQ,
    fromLocation: locationQ,
  };
  const columnSetters: Record<PutBackColumnFilter, (value: string | null) => unknown> = {
    order: setOrderQ,
    lpn: setLpnQ,
    sku: setSkuQ,
    fromLocation: setLocationQ,
  };
  const columnFiltered = PUT_BACK_COLUMN_FILTERS.some((key) => columnFilters[key].trim());

  const data = query.data;
  const rows = data
    ? data.items.filter(
        (row) =>
          (!needle || matches(row, needle)) &&
          PUT_BACK_COLUMN_FILTERS.every((key) =>
            textIncludes(COLUMN_VALUE[key](row), columnFilters[key].trim()),
          ),
      )
    : [];
  const emptyState: PutBackEmptyState = !data
    ? "none"
    : data.items.length === 0
      ? "no-rows-in-warehouse"
      : rows.length === 0
        ? "no-match"
        : "none";

  const setQ = (value: string) => void setQParam(value || null);
  const setColumnFilter = (key: PutBackColumnFilter, value: string) =>
    void columnSetters[key](value || null);
  const clearColumnFilters = () =>
    PUT_BACK_COLUMN_FILTERS.forEach((key) => void columnSetters[key](null));
  return {
    query,
    rows,
    warehouse,
    q,
    emptyState,
    truncated: !!data && data.totalElements > data.items.length,
    columnFilters,
    columnFiltered,
    hasFilters: q !== "" || columnFiltered,
    setQ,
    setColumnFilter,
    clearColumnFilters,
    clearFilters: () => {
      setQ("");
      clearColumnFilters();
    },
  };
}

export type PutBackListState = ReturnType<typeof usePutBackListState>;
