import { VARIANT_LIST_COLUMNS as C, STORAGE_KEYS } from "@/constants";
import { usePageConfig } from "@/hooks/use-page-config";

export type VariantListColumn = (typeof C)[keyof typeof C];

/** Thứ tự cột của danh sách quy cách — mặc định hiện hết. */
export const VARIANT_LIST_COLUMN_ORDER: readonly VariantListColumn[] = [
  C.SKU,
  C.NAME,
  C.PRODUCT,
  C.CATEGORY,
  C.STATUS,
  C.ACTIONS,
];
/** Mã SKU là link sang chi tiết, "Thao tác" không ẩn được — luôn hiện. */
export const LOCKED_VARIANT_LIST_COLUMNS: VariantListColumn[] = [C.SKU, C.ACTIONS];

interface VariantListConfig {
  visibleColumns: VariantListColumn[];
}

const DEFAULT_CONFIG: VariantListConfig = { visibleColumns: [...VARIANT_LIST_COLUMN_ORDER] };

const isColumn = (value: unknown): value is VariantListColumn =>
  VARIANT_LIST_COLUMN_ORDER.some((column) => column === value);

/** Bản lưu cũ có cột lạ / thiếu cột khoá / rỗng → không làm vỡ bảng, giữ thứ tự gốc. */
export function mergeVariantListConfig(
  stored: Partial<VariantListConfig>,
  fallback: VariantListConfig,
): VariantListConfig {
  const kept = Array.isArray(stored.visibleColumns) ? stored.visibleColumns.filter(isColumn) : [];
  if (kept.length === 0) return fallback;
  return {
    visibleColumns: VARIANT_LIST_COLUMN_ORDER.filter(
      (column) => kept.includes(column) || LOCKED_VARIANT_LIST_COLUMNS.includes(column),
    ),
  };
}

/**
 * Cột đang hiện của danh sách quy cách — sở thích hiển thị cá nhân nên lưu localStorage qua `usePageConfig`
 * (state-persistence), không lên URL.
 */
export function useVariantListColumns() {
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminVariantsConfig,
    DEFAULT_CONFIG,
    mergeVariantListConfig,
  );
  const visible = config.visibleColumns;
  return {
    visible,
    hasColumnConfig: visible.length !== VARIANT_LIST_COLUMN_ORDER.length,
    toggle: (column: VariantListColumn) => {
      if (LOCKED_VARIANT_LIST_COLUMNS.includes(column)) return;
      updateConfig((current) => ({
        visibleColumns: VARIANT_LIST_COLUMN_ORDER.filter((c) =>
          c === column ? !current.visibleColumns.includes(c) : current.visibleColumns.includes(c),
        ),
      }));
    },
    reset: () => updateConfig(() => DEFAULT_CONFIG),
  };
}

export type VariantListColumnsState = ReturnType<typeof useVariantListColumns>;
