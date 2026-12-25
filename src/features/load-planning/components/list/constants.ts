import { LOAD_PLAN_COLUMNS as C, LOAD_PLAN_STATUSES, PAGE_SIZE, UI_LABELS } from "@/constants";

/** Giá trị lọc trạng thái trên URL: một trạng thái BE hoặc `ALL` (BE nhận MỘT trạng thái). */
export const LOAD_PLAN_STATUS_FILTERS = [...LOAD_PLAN_STATUSES, "ALL"] as const;

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

const col = UI_LABELS.loadPlan.column;

/** Cột bảng theo thứ tự hiện — cũng là danh sách "Ẩn hiện cột"; mã kế hoạch và cột thao tác luôn hiện. */
export const LOAD_PLAN_COLUMN_KEYS = [
  C.CODE,
  C.STATUS,
  C.MODE,
  C.SHIPMENTS,
  C.VEHICLES,
  C.PACKAGES,
  C.UNPLACED,
  C.CREATED_AT,
  C.ACTIONS,
] as const;
export type LoadPlanColumn = (typeof LOAD_PLAN_COLUMN_KEYS)[number];
export const LOAD_PLAN_LOCKED_COLUMNS: readonly LoadPlanColumn[] = [C.CODE, C.ACTIONS];
export const LOAD_PLAN_COLUMN_LABELS = {
  [C.CODE]: col.code,
  [C.STATUS]: col.status,
  [C.MODE]: col.mode,
  [C.SHIPMENTS]: col.shipments,
  [C.VEHICLES]: col.vehicles,
  [C.PACKAGES]: col.packages,
  [C.UNPLACED]: col.unplaced,
  [C.CREATED_AT]: col.createdAt,
  [C.ACTIONS]: col.actions,
} satisfies Record<LoadPlanColumn, string>;
export const LOAD_PLAN_COLUMNS_STORAGE_KEY = "stockflow:admin:load-plans:columns";

/** Sở thích hiển thị (localStorage qua usePageConfig) — bộ lọc và trang nằm trên URL. */
export interface LoadPlanPageConfig {
  pageSize: number;
}

export const DEFAULT_CONFIG: LoadPlanPageConfig = { pageSize: PAGE_SIZE.md };

export function mergeStoredConfig(
  stored: Partial<LoadPlanPageConfig>,
  fallback: LoadPlanPageConfig,
): LoadPlanPageConfig {
  return {
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}
