"use client";

import { parseAsArrayOf, parseAsString, useQueryStates } from "nuqs";

import type { PickLineFilters } from "@/features/fulfillment/pick-line-selectors";

/** Khoá URL riêng của bảng dòng lấy hàng — không trùng `walk` / `cartons` / `walkAll` của lượt lấy. */
const PARSERS = {
  plLoc: parseAsString.withDefault(""),
  plLpn: parseAsString.withDefault(""),
  plSku: parseAsArrayOf(parseAsString).withDefault([]),
  plStatus: parseAsArrayOf(parseAsString).withDefault([]),
};

const toggle = (list: readonly string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/** Lọc trên header bảng dòng lấy hàng, giữ trên URL (data-table-mode-a §4.1: F5 / gửi link vẫn giữ lọc). */
export function usePickLineFilters() {
  const [q, setQ] = useQueryStates(PARSERS);
  const filters: PickLineFilters = {
    location: q.plLoc,
    lpn: q.plLpn,
    skus: q.plSku,
    statuses: q.plStatus,
  };
  return {
    filters,
    hasFilters: !!(q.plLoc.trim() || q.plLpn.trim() || q.plSku.length || q.plStatus.length),
    setLocation: (value: string) => void setQ({ plLoc: value || null }),
    setLpn: (value: string) => void setQ({ plLpn: value || null }),
    toggleSku: (value: string) => void setQ({ plSku: toggle(q.plSku, value) }),
    clearSkus: () => void setQ({ plSku: null }),
    toggleStatus: (value: string) => void setQ({ plStatus: toggle(q.plStatus, value) }),
    clearStatuses: () => void setQ({ plStatus: null }),
    reset: () => void setQ({ plLoc: null, plLpn: null, plSku: null, plStatus: null }),
  };
}
