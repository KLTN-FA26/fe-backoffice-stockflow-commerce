"use client";

import { usePageConfig } from "@/hooks/use-page-config";

interface ColumnsConfig<C extends string> {
  visibleColumns: C[];
}

/**
 * Cột đang hiện của một trang danh sách trợ lý — sở thích cá nhân nên lưu localStorage qua `usePageConfig`
 * (state-persistence), không lên URL. Bản lưu cũ có cột lạ / rỗng / thiếu cột khoá → không làm vỡ bảng.
 * `defaults`: bộ cột mặc định vừa khung 1366px (data-table-mode-a); cột còn lại bật được qua "Chọn cột hiển thị".
 */
export function useListColumns<C extends string>(
  storageKey: string,
  columns: readonly C[],
  locked: readonly C[],
  defaults: readonly C[] = columns,
) {
  const fallback: ColumnsConfig<C> = {
    visibleColumns: columns.filter(
      (column) => defaults.includes(column) || locked.includes(column),
    ),
  };
  const isColumn = (value: unknown): value is C => columns.some((column) => column === value);
  const { config, updateConfig } = usePageConfig<ColumnsConfig<C>>(
    storageKey,
    fallback,
    (stored, base) => {
      const kept = Array.isArray(stored.visibleColumns)
        ? stored.visibleColumns.filter(isColumn)
        : [];
      if (kept.length === 0) return base;
      return {
        visibleColumns: columns.filter(
          (column) => kept.includes(column) || locked.includes(column),
        ),
      };
    },
  );
  const visible = config.visibleColumns.filter(isColumn);
  return {
    available: columns,
    visible,
    locked,
    defaults: fallback.visibleColumns,
    hasColumnConfig:
      visible.length !== fallback.visibleColumns.length ||
      visible.some((column) => !fallback.visibleColumns.includes(column)),
    toggle: (column: C) => {
      if (locked.includes(column)) return;
      updateConfig((current) => ({
        visibleColumns: columns.filter((c) =>
          c === column ? !current.visibleColumns.includes(c) : current.visibleColumns.includes(c),
        ),
      }));
    },
    reset: () => updateConfig(() => fallback),
  };
}

export type ListColumnsState<C extends string> = ReturnType<typeof useListColumns<C>>;
