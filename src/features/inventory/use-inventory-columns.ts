"use client";

import { usePageConfig } from "@/hooks/use-page-config";

interface ColumnsConfig {
  visibleColumns: string[];
}

/**
 * Cột đang hiện của một bảng kho — sở thích cá nhân, `usePageConfig` (state-persistence), không lên URL. Bản lưu có cột
 * lạ / thiếu cột khoá / rỗng → về mặc định, giữ đúng thứ tự cột gốc (data-table-mode-a §4.2).
 */
export function useInventoryColumns(storageKey: string, all: readonly string[], locked: string[]) {
  const defaults = [...all];
  const merge = (stored: Partial<ColumnsConfig>, fallback: ColumnsConfig): ColumnsConfig => {
    const kept = Array.isArray(stored.visibleColumns) ? stored.visibleColumns : [];
    const known = kept.filter((c) => all.includes(c));
    return {
      visibleColumns:
        known.length === 0
          ? fallback.visibleColumns
          : all.filter((c) => known.includes(c) || locked.includes(c)),
    };
  };
  const { config, updateConfig } = usePageConfig(storageKey, { visibleColumns: defaults }, merge);
  const visible = config.visibleColumns;
  const reset = () => updateConfig(() => ({ visibleColumns: defaults }));
  return {
    visible,
    defaults,
    locked,
    hasColumnConfig: visible.length !== defaults.length,
    toggle: (column: string) => {
      if (locked.includes(column)) return;
      updateConfig((current) => ({
        visibleColumns: all.filter((c) =>
          c === column ? !current.visibleColumns.includes(c) : current.visibleColumns.includes(c),
        ),
      }));
    },
    reset,
  };
}

export type InventoryColumnsState = ReturnType<typeof useInventoryColumns>;
