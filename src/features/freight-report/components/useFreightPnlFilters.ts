"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { STORAGE_KEYS } from "@/constants/storage-keys";

import { usePagedList } from "@/hooks/use-paged-list";

import { resolveFreightPeriod } from "../selectors";

const NO_SORT = new Set<string>();
const PARSERS = { from: parseAsString, to: parseAsString, customerId: parseAsString };

interface Patch {
  from?: string | null;
  to?: string | null;
  customerId?: string | null;
}

/**
 * Bộ lọc của báo cáo trên URL (nuqs) với ĐÚNG tên tham số BE (`from`, `to`, `customerId`) — F5 / gửi link giữ nguyên kỳ.
 * Đổi lọc → về trang 1. Số dòng mỗi trang ở localStorage (sở thích hiển thị).
 */
export function useFreightPnlFilters() {
  const paged = usePagedList(STORAGE_KEYS.adminFreightPnlConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = resolveFreightPeriod(q.from, q.to, q.customerId);
  const set = (patch: Patch) => {
    void setQ(patch);
    paged.resetPage();
  };
  const hasFilters = !!q.from || !!q.to || !!q.customerId;
  return {
    paged,
    period,
    customerId: q.customerId,
    hasFilters,
    setFrom: (value: string) => set({ from: value || null }),
    setTo: (value: string) => set({ to: value || null }),
    setCustomerId: (value: string) => set({ customerId: value || null }),
    clear: () => set({ from: null, to: null, customerId: null }),
  };
}

export type FreightPnlFilterState = ReturnType<typeof useFreightPnlFilters>;
