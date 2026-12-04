"use client";

import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import {
  CYCLE_COUNT_STATUSES,
  CYCLE_COUNT_STORAGE_KEYS,
  CYCLE_COUNT_TRIGGERS,
} from "@/constants/cycle-count";
import { INVENTORY_PAGE_SIZES } from "@/constants/inventory";
import { PAGE_SIZE } from "@/constants/table";

import { usePageConfig } from "@/hooks/use-page-config";

import type { CycleCountPageFilters } from "./cycle-count-selectors";

interface CycleCountListConfig {
  pageSize: number;
}

const DEFAULT_CONFIG: CycleCountListConfig = { pageSize: PAGE_SIZE.md };

// Bộ lọc + trang một-based nằm trên URL (nuqs); cỡ trang là tuỳ chọn của trình duyệt (state-persistence).
// `status`, `mine` (→ `assignedUserId`) gửi BE; mã phiếu / nguồn phiếu / ngày kiểm BE không có tham số → lọc trên trang đang xem (backoffice-erp-ui A5).
const LIST_PARSERS = {
  status: parseAsStringLiteral(CYCLE_COUNT_STATUSES),
  trigger: parseAsStringLiteral(CYCLE_COUNT_TRIGGERS),
  mine: parseAsBoolean.withDefault(false),
  code: parseAsString.withDefault(""),
  from: parseAsString.withDefault(""),
  to: parseAsString.withDefault(""),
  page: parseAsInteger.withDefault(1),
};

function mergeConfig(
  stored: Partial<CycleCountListConfig>,
  fallback: CycleCountListConfig,
): CycleCountListConfig {
  const pageSize = INVENTORY_PAGE_SIZES.find((size) => size === stored.pageSize);
  return { pageSize: pageSize ?? fallback.pageSize };
}

export function useCycleCountFilters() {
  const [query, setQuery] = useQueryStates(LIST_PARSERS);
  const { config, updateConfig } = usePageConfig(
    CYCLE_COUNT_STORAGE_KEYS.list,
    DEFAULT_CONFIG,
    mergeConfig,
  );
  const pageFilters: CycleCountPageFilters = {
    code: query.code,
    trigger: query.trigger,
    from: query.from,
    to: query.to,
  };
  const pageFiltered = Boolean(query.code.trim() || query.trigger || query.from || query.to);
  return {
    status: query.status,
    mine: query.mine,
    pageFilters,
    /** Có lọc chỉ áp trên trang đang xem (BE không có tham số). */
    pageFiltered,
    hasFilters: Boolean(query.status) || query.mine || pageFiltered,
    page: Math.max(1, query.page),
    size: config.pageSize,
    // Đổi bộ lọc quay về trang đầu trong cùng một lần cập nhật URL.
    setStatus: (status: (typeof CYCLE_COUNT_STATUSES)[number] | null) =>
      setQuery({ status, page: null }),
    setMine: (mine: boolean) => setQuery({ mine: mine || null, page: null }),
    setTrigger: (trigger: (typeof CYCLE_COUNT_TRIGGERS)[number] | null) =>
      setQuery({ trigger, page: null }),
    setCode: (code: string) => setQuery({ code: code || null, page: null }),
    setRange: (range: { from: string; to: string }) =>
      setQuery({ from: range.from || null, to: range.to || null, page: null }),
    setPage: (page: number) => setQuery({ page }),
    setSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setQuery({ page: null });
    },
    reset: () => setQuery(null),
  };
}
