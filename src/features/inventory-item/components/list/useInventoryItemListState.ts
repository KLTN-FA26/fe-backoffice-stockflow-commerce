import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { parseAsBoolean, parseAsString, useQueryState } from "nuqs";

import { INVENTORY_PERMISSIONS, STORAGE_KEYS } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageConfig } from "@/hooks/use-page-config";
import { useUrlFilters } from "@/hooks/use-url-filters";
import { useCan } from "@/lib/auth";
import { useOptionalWorkspaceWarehouse } from "@/lib/workspace";
import { useInventoryItems } from "@/features/inventory-item/queries";

import {
  COLUMN_FILTER_KEYS,
  DEFAULT_COLUMNS,
  DEFAULT_CONFIG,
  LOCKED_COLUMNS,
  mergeStoredConfig,
  NO_FILTERS,
} from "./constants";
import { useItemHrefs } from "../useItemHrefs";
import { matchesItemColumnSearch } from "./header-filters";
import { formatItemSort, itemSortParam, parseItemSort } from "./sort";

import type { InventoryItemSummary } from "@/features/inventory-item/types";
import type { InventoryItemPageConfig } from "./constants";
import type { SortDir } from "./sort";

export type InventoryItemListEmptyState = "none" | "no-items" | "no-results" | "invalid-page";

/**
 * State trang danh sách hồ sơ hàng tồn — search/page + lọc cột trên URL (nuqs), cột + số dòng trong
 * localStorage (state-persistence.md). URL `page` 1-based, BE 0-based.
 */
export function useInventoryItemListState(canRead = true) {
  const router = useRouter();
  const hrefs = useItemHrefs();
  const filters = useUrlFilters(NO_FILTERS);
  const { config, updateConfig } = usePageConfig<InventoryItemPageConfig>(
    STORAGE_KEYS.adminInventoryItemsConfig,
    DEFAULT_CONFIG,
    mergeStoredConfig,
  );
  // Lọc trên header cột SKU / Mã vạch — khoá URL riêng, tách khỏi ô tìm chính `q`
  const [skuFilter, setSkuFilter] = useQueryState(
    COLUMN_FILTER_KEYS.sku,
    parseAsString.withDefault(""),
  );
  const [barcodeFilter, setBarcodeFilter] = useQueryState(
    COLUMN_FILTER_KEYS.barcode,
    parseAsString.withDefault(""),
  );
  // Số tồn / sort theo tồn / lọc kho cần quyền đọc tồn — thiếu mà gửi thì BE 403 (BE #555, #556). UI-only, BE re-check.
  const canReadStock = useCan(INVENTORY_PERMISSIONS.stockRead);
  // Trong tab "Kho": mọi số tồn chỉ tính ở kho của tab (BE `warehouse` = prefix)
  const workspace = useOptionalWorkspaceWarehouse();
  // "Chỉ SKU còn hàng" (BE `inStock`) — khoá URL riêng; chỉ có hiệu lực khi đọc được tồn (thiếu quyền → bỏ qua, không 403)
  const [inStockFlag, setInStockFlag] = useQueryState("inStock", parseAsBoolean.withDefault(false));
  const inStock = canReadStock && inStockFlag;
  const debouncedSku = useDebouncedValue(skuFilter, 300).trim();
  const debouncedBarcode = useDebouncedValue(barcodeFilter, 300).trim();
  const query = useInventoryItems(
    {
      page: Math.max(0, filters.page - 1),
      size: config.pageSize,
      // BE chỉ có một `q` (SKU HOẶC mã vạch): ô tìm chính ưu tiên; không có thì gửi chữ của ô lọc cột để
      // thu hẹp, rồi lọc đúng theo cột ở `items` bên dưới.
      q: filters.debouncedQ.trim() || debouncedSku || debouncedBarcode,
      warehouse: canReadStock ? workspace?.prefix : undefined,
      inStock: inStock || undefined,
      sort: itemSortParam(filters.sort, canReadStock),
    },
    { enabled: canRead },
  );

  const hasColumnFilters = skuFilter.trim() !== "" || barcodeFilter.trim() !== "";
  const hasFilters = filters.q.trim() !== "" || hasColumnFilters || inStock;
  const page = query.data;
  const items = useMemo(
    () =>
      (page?.items ?? []).filter((row) =>
        matchesItemColumnSearch(row, { sku: debouncedSku, barcode: debouncedBarcode }),
      ),
    [page, debouncedSku, debouncedBarcode],
  );
  const emptyState: InventoryItemListEmptyState = !page
    ? "none"
    : page.totalElements === 0 || (page.items.length > 0 && items.length === 0)
      ? hasFilters
        ? "no-results"
        : "no-items"
      : page.items.length === 0
        ? "invalid-page"
        : "none";

  const setColumnFilter = (set: (value: string | null) => unknown) => (value: string) => {
    void set(value || null);
    void filters.setPage(1);
  };

  /** Bỏ mọi lọc trên URL: ô tìm chính + lọc cột (filters.reset() không biết khoá lọc cột). */
  const clearFilters = () => {
    filters.reset();
    void setSkuFilter(null);
    void setBarcodeFilter(null);
    void setInStockFlag(null);
  };

  const toggleColumn = (column: string) => {
    if (LOCKED_COLUMNS.includes(column)) return;
    updateConfig((c) => ({
      ...c,
      visibleColumns: c.visibleColumns.includes(column)
        ? c.visibleColumns.filter((x) => x !== column)
        : [...c.visibleColumns, column],
    }));
  };

  const changePageSize = (pageSize: number) => {
    updateConfig((c) => ({ ...c, pageSize }));
    void filters.setPage(1);
  };

  const resetAll = () => {
    updateConfig(() => DEFAULT_CONFIG);
    clearFilters();
  };

  const setInStock = (next: boolean) => {
    void setInStockFlag(next || null);
    void filters.setPage(1);
  };

  const setSort = (column: string, direction: SortDir) => {
    void filters.setSort(formatItemSort(column, direction));
    void filters.setPage(1);
  };

  const navigateToDetail = (item: InventoryItemSummary) => router.push(hrefs.detail(item.id));

  return {
    canRead,
    canReadStock,
    inWorkspace: workspace !== null,
    sort: parseItemSort(filters.sort, canReadStock),
    inStock,
    setInStock,
    setSort,
    filters,
    config,
    updateConfig,
    query,
    items,
    columnSearch: { sku: skuFilter, barcode: barcodeFilter },
    setSkuFilter: setColumnFilter(setSkuFilter),
    setBarcodeFilter: setColumnFilter(setBarcodeFilter),
    hasFilters,
    hasColumnFilters,
    clearFilters,
    emptyState,
    toggleColumn,
    changePageSize,
    resetAll,
    navigateToDetail,
    hasColumnConfig: config.visibleColumns.length !== DEFAULT_COLUMNS.length,
  };
}

export type InventoryItemListState = ReturnType<typeof useInventoryItemListState>;
