"use client";

import { parseAsInteger, useQueryState } from "nuqs";

import { PAGE_SIZE } from "@/constants";
import { SETTINGS_TABLE } from "@/constants/settings-table";

import { usePageConfig } from "./use-page-config";

const DEFAULT = { pageSize: PAGE_SIZE.sm as number, columns: [] as string[] };
const merge = (stored: Partial<typeof DEFAULT>, fallback: typeof DEFAULT) => ({
  pageSize:
    typeof stored.pageSize === "number" && stored.pageSize > 0
      ? stored.pageSize
      : fallback.pageSize,
  columns: Array.isArray(stored.columns)
    ? stored.columns.filter((v): v is string => typeof v === "string")
    : [],
});
export function useSettingsPaging(key: string) {
  const [page, setPage] = useQueryState(key, parseAsInteger.withDefault(1));
  const { config, updateConfig } = usePageConfig(SETTINGS_TABLE.storageKey(key), DEFAULT, merge);
  return {
    page: Math.max(0, page - 1),
    size: config.pageSize,
    columns: config.columns,
    goTo: (n: number) => void setPage(n + 1),
    setSize: (pageSize: number) => {
      updateConfig((v) => ({ ...v, pageSize }));
      void setPage(1);
    },
    setColumns: (columns: string[]) => updateConfig((v) => ({ ...v, columns })),
  };
}
