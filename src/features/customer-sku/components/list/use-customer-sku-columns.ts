import { CUSTOMER_SKU_COLUMNS as C, STORAGE_KEYS } from "@/constants";
import { usePageConfig } from "@/hooks/use-page-config";

export type CustomerSkuColumn = (typeof C)[keyof typeof C];

/** Thứ tự cột của danh sách SKU khách — mặc định hiện hết. */
export const CUSTOMER_SKU_COLUMN_ORDER: readonly CustomerSkuColumn[] = [
  C.SKU,
  C.NAME,
  C.CUSTOMER,
  C.STATUS,
  C.PRODUCT,
  C.SOURCE,
  C.CREATED_AT,
  C.ACTIONS,
];
/** SKU là link sang chi tiết, "Thao tác" không ẩn được — luôn hiện. */
export const LOCKED_CUSTOMER_SKU_COLUMNS: CustomerSkuColumn[] = [C.SKU, C.ACTIONS];

interface CustomerSkuListConfig {
  visibleColumns: CustomerSkuColumn[];
}

const DEFAULT_CONFIG: CustomerSkuListConfig = { visibleColumns: [...CUSTOMER_SKU_COLUMN_ORDER] };

const isColumn = (value: unknown): value is CustomerSkuColumn =>
  CUSTOMER_SKU_COLUMN_ORDER.some((column) => column === value);

/** Bản lưu cũ có cột lạ / thiếu cột khoá / rỗng → không làm vỡ bảng, giữ thứ tự gốc. */
export function mergeCustomerSkuListConfig(
  stored: Partial<CustomerSkuListConfig>,
  fallback: CustomerSkuListConfig,
): CustomerSkuListConfig {
  const kept = Array.isArray(stored.visibleColumns) ? stored.visibleColumns.filter(isColumn) : [];
  if (kept.length === 0) return fallback;
  return {
    visibleColumns: CUSTOMER_SKU_COLUMN_ORDER.filter(
      (column) => kept.includes(column) || LOCKED_CUSTOMER_SKU_COLUMNS.includes(column),
    ),
  };
}

/** Cột đang hiện — sở thích cá nhân nên lưu localStorage qua `usePageConfig` (state-persistence), không lên URL. */
export function useCustomerSkuColumns() {
  const { config, updateConfig } = usePageConfig(
    STORAGE_KEYS.adminCustomerSkusConfig,
    DEFAULT_CONFIG,
    mergeCustomerSkuListConfig,
  );
  const visible = config.visibleColumns;
  return {
    visible,
    hasColumnConfig: visible.length !== CUSTOMER_SKU_COLUMN_ORDER.length,
    toggle: (column: CustomerSkuColumn) => {
      if (LOCKED_CUSTOMER_SKU_COLUMNS.includes(column)) return;
      updateConfig((current) => ({
        visibleColumns: CUSTOMER_SKU_COLUMN_ORDER.filter((c) =>
          c === column ? !current.visibleColumns.includes(c) : current.visibleColumns.includes(c),
        ),
      }));
    },
    reset: () => updateConfig(() => DEFAULT_CONFIG),
  };
}

export type CustomerSkuColumnsState = ReturnType<typeof useCustomerSkuColumns>;
