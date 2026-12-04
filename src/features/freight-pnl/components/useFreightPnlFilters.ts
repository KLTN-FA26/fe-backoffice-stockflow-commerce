"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";

import { FREIGHT_PNL_SORTABLE, resolveMonths } from "../selectors";

import type { FreightPnlFilter } from "../selectors";

const PARSERS = { fromMonth: parseAsString, toMonth: parseAsString, customerId: parseAsString };

interface Patch {
  fromMonth?: string | null;
  toMonth?: string | null;
  customerId?: string | null;
}

/**
 * Bộ lọc của báo cáo trên URL (nuqs): `fromMonth` / `toMonth` (yyyy-MM, mặc định tháng này) và `customerId`, cùng trang
 * và cột sắp xếp. Gửi BE nguyên tháng (`from` / `to` = YYYY-MM, BE `FreightPnlReportController`) — kỳ là tháng ký hợp
 * đồng. Đổi lọc → về trang 1.
 */
export function useFreightPnlFilters() {
  const paged = usePagedList(STORAGE_KEYS.adminFreightPnlConfig, FREIGHT_PNL_SORTABLE);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = resolveMonths(q.fromMonth, q.toMonth);
  const filter: FreightPnlFilter = {
    from: period.months.from,
    to: period.months.to,
    customerId: q.customerId || undefined,
  };
  const set = (patch: Patch) => {
    void setQ(patch);
    paged.resetPage();
  };
  return {
    paged,
    filter,
    period,
    customerId: q.customerId,
    hasFilters: !!q.fromMonth || !!q.toMonth || !!q.customerId,
    setFromMonth: (value: string) => set({ fromMonth: value || null }),
    setToMonth: (value: string) => set({ toMonth: value || null }),
    setCustomerId: (value: string) => set({ customerId: value || null }),
    clear: () => set({ fromMonth: null, toMonth: null, customerId: null }),
  };
}

export type FreightPnlFilterState = ReturnType<typeof useFreightPnlFilters>;
