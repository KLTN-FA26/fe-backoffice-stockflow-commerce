"use client";

import { parseAsArrayOf, parseAsString, useQueryStates } from "nuqs";

import { hasCollectionFilters } from "../../selectors-lists";

import type { CollectionFilters } from "../../selectors-lists";

// Lọc chạy phía FE trên dòng đã tải — KHÔNG gửi lên BE (đổi lọc không gọi lại API, contract §2.2 không có tham số lọc)
const PARSERS = {
  q: parseAsString.withDefault(""),
  contract: parseAsString.withDefault(""),
  order: parseAsString.withDefault(""),
  customer: parseAsString.withDefault(""),
  salesperson: parseAsString.withDefault(""),
  priority: parseAsArrayOf(parseAsString).withDefault([]),
};

const CLEARED = {
  q: null,
  contract: null,
  order: null,
  customer: null,
  salesperson: null,
  priority: null,
};

/**
 * Bộ lọc trang "Cần thu" trên URL (state-persistence: người khác mở link thấy cùng thứ, F5 giữ nguyên): tìm chính, lọc
 * chữ trên header từng cột, mức ưu tiên (chọn nhiều).
 */
export function useCollectionFilters() {
  const [filters, setFilters] = useQueryStates(PARSERS);
  const value: CollectionFilters = filters;
  return {
    filters: value,
    hasFilters: hasCollectionFilters(value),
    set: (patch: Partial<Omit<CollectionFilters, "priority">> & { priority?: string[] }) =>
      void setFilters(patch),
    togglePriority: (priority: string) =>
      void setFilters({
        priority: filters.priority.includes(priority)
          ? filters.priority.filter((value) => value !== priority)
          : [...filters.priority, priority],
      }),
    clearColumnSearch: () =>
      void setFilters({ contract: null, order: null, customer: null, salesperson: null }),
    reset: () => void setFilters(CLEARED),
  };
}

export type CollectionFiltersState = ReturnType<typeof useCollectionFilters>;
