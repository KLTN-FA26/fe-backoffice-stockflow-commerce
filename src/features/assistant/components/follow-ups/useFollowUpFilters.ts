"use client";

import { parseAsArrayOf, parseAsString, useQueryStates } from "nuqs";

import { hasFollowUpFilters } from "../../selectors-lists";

import type { FollowUpFilters } from "../../selectors-lists";

// Lọc chạy phía FE trên dòng đã tải — KHÔNG gửi lên BE (đổi lọc không gọi lại API, contract §3.3 không có tham số lọc)
const PARSERS = {
  q: parseAsString.withDefault(""),
  code: parseAsString.withDefault(""),
  producer: parseAsString.withDefault(""),
  affects: parseAsString.withDefault(""),
  reason: parseAsArrayOf(parseAsString).withDefault([]),
};

const CLEARED = { q: null, code: null, producer: null, affects: null, reason: null };

/**
 * Bộ lọc trang "Cần đôn đốc" trên URL (state-persistence): tìm chính, lọc chữ trên header (mã lệnh, nhà sản xuất, đơn
 * bị ảnh hưởng), lý do (chọn nhiều).
 */
export function useFollowUpFilters() {
  const [filters, setFilters] = useQueryStates(PARSERS);
  const value: FollowUpFilters = filters;
  return {
    filters: value,
    hasFilters: hasFollowUpFilters(value),
    set: (patch: Partial<Omit<FollowUpFilters, "reason">> & { reason?: string[] }) =>
      void setFilters(patch),
    toggleReason: (reason: string) =>
      void setFilters({
        reason: filters.reason.includes(reason)
          ? filters.reason.filter((value) => value !== reason)
          : [...filters.reason, reason],
      }),
    clearColumnSearch: () => void setFilters({ code: null, producer: null, affects: null }),
    reset: () => void setFilters(CLEARED),
  };
}

export type FollowUpFiltersState = ReturnType<typeof useFollowUpFilters>;
