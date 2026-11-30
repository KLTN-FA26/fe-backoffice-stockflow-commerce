"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagedList } from "@/hooks/use-paged-list";

import type { LotListParams } from "../api";

const NO_SORT = new Set<string>();
const PARSERS = {
  sku: parseAsString,
  lotNumber: parseAsString,
  warehouseId: parseAsString,
  from: parseAsString,
  to: parseAsString,
  orderId: parseAsString,
};
type Key = keyof typeof PARSERS;

/**
 * Bộ lọc lô trên URL (nuqs) với ĐÚNG tên tham số BE: `sku`, `lotNumber`, `warehouseId`, `from`, `to`, `orderId` — trang
 * đơn mở `?orderId=` là danh sách đã lọc sẵn (L-1). Ô gõ chữ chờ 300 ms mới gọi BE; đổi lọc → về trang 1.
 */
export function useLotTraceFilters() {
  const paged = usePagedList(STORAGE_KEYS.adminLotTraceConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const sku = useDebouncedValue((q.sku ?? "").trim(), 300);
  const lotNumber = useDebouncedValue((q.lotNumber ?? "").trim(), 300);
  const params: LotListParams = {
    sku: sku || undefined,
    lotNumber: lotNumber || undefined,
    warehouseId: q.warehouseId || undefined,
    from: q.from || undefined,
    to: q.to || undefined,
    orderId: q.orderId || undefined,
    page: paged.apiPage,
    size: paged.pageSize,
  };
  const set = (key: Key, value: string | null) => {
    void setQ({ [key]: value || null });
    paged.resetPage();
  };
  return {
    paged,
    params,
    values: q,
    hasFilters: Object.values(q).some((value) => !!value),
    set,
    clear: () => {
      void setQ({
        sku: null,
        lotNumber: null,
        warehouseId: null,
        from: null,
        to: null,
        orderId: null,
      });
      paged.resetPage();
    },
  };
}

export type LotTraceFilterState = ReturnType<typeof useLotTraceFilters>;
