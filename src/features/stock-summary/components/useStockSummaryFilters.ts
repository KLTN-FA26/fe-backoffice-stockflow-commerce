"use client";

import { parseAsBoolean, parseAsString, useQueryStates } from "nuqs";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useFinancePeriod } from "@/hooks/use-finance-period";
import { usePagedList } from "@/hooks/use-paged-list";

import type { StockSummaryFilter } from "../selectors";

const NO_SORT = new Set<string>();
const PARSERS = {
  warehouseId: parseAsString,
  customerId: parseAsString,
  sku: parseAsString,
  includeZero: parseAsBoolean,
};

interface Patch {
  warehouseId?: string | null;
  customerId?: string | null;
  sku?: string | null;
  includeZero?: boolean | null;
}

/**
 * Bộ lọc của báo cáo trên URL (nuqs) với ĐÚNG tên tham số BE (`warehouseId`, `customerId`, `sku`, `includeZero`), nên link
 * từ màn khác gửi thẳng được. Kỳ dùng chung cách của màn tài chính (mở ra là Tháng này) và không phải bộ lọc: "Bỏ bộ lọc"
 * không đụng tới. Đổi gì cũng về trang 1. SKU gõ tay → chờ 300 ms mới gọi BE.
 */
export function useStockSummaryFilters() {
  const paged = usePagedList(STORAGE_KEYS.adminStockSummaryConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = useFinancePeriod();
  const sku = (q.sku ?? "").trim();
  const debouncedSku = useDebouncedValue(sku, 300);

  const filter: StockSummaryFilter = {
    from: period.period.range.from,
    to: period.period.range.to,
    warehouseId: q.warehouseId || undefined,
    customerId: q.customerId || undefined,
    sku: debouncedSku || undefined,
    includeZero: q.includeZero === true || undefined,
  };
  const set = (patch: Patch) => {
    void setQ(patch);
    paged.resetPage();
  };
  const hasFilters = !!q.warehouseId || !!q.customerId || !!sku || q.includeZero === true;

  return {
    paged,
    filter,
    period,
    skuDraft: q.sku ?? "",
    warehouseId: q.warehouseId,
    customerId: q.customerId,
    includeZero: q.includeZero === true,
    hasFilters,
    setWarehouseId: (value: string | null) => set({ warehouseId: value }),
    setCustomerId: (value: string) => set({ customerId: value || null }),
    setSku: (value: string) => set({ sku: value || null }),
    setIncludeZero: (value: boolean) => set({ includeZero: value ? true : null }),
    clear: () =>
      set({
        warehouseId: null,
        customerId: null,
        sku: null,
        includeZero: null,
      }),
  };
}

export type StockSummaryFilterState = ReturnType<typeof useStockSummaryFilters>;
