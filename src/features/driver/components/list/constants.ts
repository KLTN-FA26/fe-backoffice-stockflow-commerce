import { DRIVER_COLUMNS as C, DRIVER_STATUSES, PAGE_SIZE, UI_LABELS } from "@/constants";

/** Giá trị lọc trạng thái trên URL: một trạng thái BE hoặc `ALL` (BE nhận MỘT trạng thái). */
export const DRIVER_STATUS_FILTERS = [...DRIVER_STATUSES, "ALL"] as const;

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

/** Sở thích hiển thị (localStorage qua usePageConfig) — bộ lọc và trang nằm trên URL. */
export interface DriverPageConfig {
  pageSize: number;
}

export const DEFAULT_CONFIG: DriverPageConfig = { pageSize: PAGE_SIZE.md };

export function mergeStoredConfig(
  stored: Partial<DriverPageConfig>,
  fallback: DriverPageConfig,
): DriverPageConfig {
  return {
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}

/** Cột của bảng tài xế theo thứ tự hiện; thao tác luôn cuối, không nằm trong "Ẩn hiện cột". */
export const DRIVER_COLUMN_KEYS = [
  C.NAME,
  C.WAREHOUSE,
  C.LICENSE_CLASS,
  C.PHONE,
  C.STATUS,
  C.NOTE,
  C.UPDATED_AT,
  C.ACTIONS,
] as const;
export type DriverColumn = (typeof DRIVER_COLUMN_KEYS)[number];

/** Ghi chú ẩn mặc định — bảng đủ gọn, bật lại ở "Ẩn hiện cột". */
export const DEFAULT_DRIVER_COLUMNS: readonly DriverColumn[] = DRIVER_COLUMN_KEYS.filter(
  (key) => key !== C.NOTE,
);
/** Tên tài xế và thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOCKED_DRIVER_COLUMNS: readonly DriverColumn[] = [C.NAME, C.ACTIONS];

const COL = UI_LABELS.driver.column;
export const DRIVER_COLUMN_LABELS: Record<DriverColumn, string> = {
  [C.NAME]: COL.name,
  [C.WAREHOUSE]: COL.warehouse,
  [C.LICENSE_CLASS]: COL.licenseClass,
  [C.PHONE]: COL.phone,
  [C.STATUS]: COL.status,
  [C.NOTE]: COL.note,
  [C.UPDATED_AT]: COL.updatedAt,
  [C.ACTIONS]: COL.actions,
};
