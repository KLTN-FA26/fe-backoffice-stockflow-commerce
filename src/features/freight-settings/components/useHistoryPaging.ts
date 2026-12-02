"use client";

import { parseAsInteger, useQueryState } from "nuqs";

import { PAGE_SIZE } from "@/constants";
import { STORAGE_KEYS } from "@/constants/storage-keys";

import { usePageConfig } from "@/hooks/use-page-config";

/** Hai bảng trên một trang: mỗi bảng một khoá trang riêng trên URL (không chung `page`). */
export const HISTORY_PAGE_KEYS = { budget: "budgetPage", switch: "switchPage" } as const;

interface HistoryConfig {
  pageSize: number;
}
const DEFAULT_CONFIG: HistoryConfig = { pageSize: PAGE_SIZE.sm };
const mergeConfig = (stored: Partial<HistoryConfig>, fallback: HistoryConfig): HistoryConfig => ({
  pageSize:
    typeof stored.pageSize === "number" && stored.pageSize > 0
      ? stored.pageSize
      : fallback.pageSize,
});

/**
 * Trang của một bảng nhật ký trên URL (khoá riêng, F5 / gửi link giữ trang), số dòng mỗi trang trong localStorage (sở thích
 * hiển thị, state-persistence). Đổi số dòng → về trang đầu.
 */
export function useHistoryPaging(key: string) {
  const [page, setPage] = useQueryState(key, parseAsInteger.withDefault(1));
  const { config, updateConfig } = usePageConfig<HistoryConfig>(
    STORAGE_KEYS.adminFreightSettingsConfig,
    DEFAULT_CONFIG,
    mergeConfig,
  );
  return {
    apiPage: Math.max(0, page - 1),
    pageSize: config.pageSize,
    goTo: (zeroBased: number) => void setPage(zeroBased + 1),
    changePageSize: (pageSize: number) => {
      updateConfig((current) => ({ ...current, pageSize }));
      void setPage(1);
    },
  };
}
