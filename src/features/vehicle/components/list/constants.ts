import { PAGE_SIZE, UI_LABELS, VEHICLE_COLUMNS as C, VEHICLE_STATUSES } from "@/constants";

/** Giá trị lọc trạng thái trên URL: một trạng thái BE hoặc `ALL` (BE nhận MỘT trạng thái). */
export const VEHICLE_STATUS_FILTERS = [...VEHICLE_STATUSES, "ALL"] as const;

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

/** Sở thích hiển thị (localStorage qua usePageConfig) — bộ lọc và trang nằm trên URL. */
export interface VehiclePageConfig {
  pageSize: number;
  showFleet: boolean;
}

export const DEFAULT_CONFIG: VehiclePageConfig = { pageSize: PAGE_SIZE.md, showFleet: false };

export function mergeStoredConfig(
  stored: Partial<VehiclePageConfig>,
  fallback: VehiclePageConfig,
): VehiclePageConfig {
  return {
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
    showFleet: typeof stored.showFleet === "boolean" ? stored.showFleet : fallback.showFleet,
  };
}

/** Cột của bảng xe theo thứ tự hiện; thao tác luôn cuối, không nằm trong "Ẩn hiện cột". */
export const VEHICLE_COLUMN_KEYS = [
  C.PLATE,
  C.VEHICLE_TYPE,
  C.WAREHOUSE,
  C.STATUS,
  C.NOTE,
  C.UPDATED_AT,
  C.ACTIONS,
] as const;
export type VehicleColumn = (typeof VEHICLE_COLUMN_KEYS)[number];

export const DEFAULT_VEHICLE_COLUMNS: readonly VehicleColumn[] = VEHICLE_COLUMN_KEYS;
/** Biển số và thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOCKED_VEHICLE_COLUMNS: readonly VehicleColumn[] = [C.PLATE, C.ACTIONS];

const COL = UI_LABELS.vehicle.column;
export const VEHICLE_COLUMN_LABELS: Record<VehicleColumn, string> = {
  [C.PLATE]: COL.plate,
  [C.VEHICLE_TYPE]: COL.vehicleType,
  [C.WAREHOUSE]: COL.warehouse,
  [C.STATUS]: COL.status,
  [C.NOTE]: COL.note,
  [C.UPDATED_AT]: COL.updatedAt,
  [C.ACTIONS]: COL.actions,
};
