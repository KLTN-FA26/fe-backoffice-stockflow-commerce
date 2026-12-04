import {
  PAGE_SIZE,
  UI_LABELS,
  VEHICLE_TYPE_COLUMNS as C,
  VEHICLE_TYPE_STATUSES,
} from "@/constants";

/** Giá trị lọc trạng thái trên URL: một trạng thái BE hoặc `ALL` (BE nhận MỘT trạng thái). */
export const VEHICLE_TYPE_STATUS_FILTERS = [...VEHICLE_TYPE_STATUSES, "ALL"] as const;

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

/** Sở thích hiển thị (localStorage qua usePageConfig) — bộ lọc và trang nằm trên URL. */
export interface VehicleTypePageConfig {
  pageSize: number;
}

export const DEFAULT_CONFIG: VehicleTypePageConfig = { pageSize: PAGE_SIZE.md };

export function mergeStoredConfig(
  stored: Partial<VehicleTypePageConfig>,
  fallback: VehicleTypePageConfig,
): VehicleTypePageConfig {
  return {
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}

/** Cột của bảng loại xe theo thứ tự hiện; thao tác luôn đứng cuối và không nằm trong "Ẩn hiện cột". */
export const VEHICLE_TYPE_COLUMN_KEYS = [
  C.CODE,
  C.NAME,
  C.KIND,
  C.INNER_SIZE,
  C.PAYLOAD,
  C.AVAILABLE_COUNT,
  C.DOOR,
  C.GUSSET,
  C.STATUS,
  C.ACTIONS,
] as const;
export type VehicleTypeColumn = (typeof VEHICLE_TYPE_COLUMN_KEYS)[number];

/** Mặc định ẩn "Cửa" và "Khe góc": bảng 9 cột làm cột Trạng thái bị đẩy ra ngoài màn; bật lại qua "Ẩn hiện cột". */
export const DEFAULT_VEHICLE_TYPE_COLUMNS: readonly VehicleTypeColumn[] =
  VEHICLE_TYPE_COLUMN_KEYS.filter((key) => key !== C.DOOR && key !== C.GUSSET);
/** Mã và thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOCKED_VEHICLE_TYPE_COLUMNS: readonly VehicleTypeColumn[] = [C.CODE, C.ACTIONS];

export const VEHICLE_TYPE_COLUMN_LABELS: Record<VehicleTypeColumn, string> = {
  [C.CODE]: UI_LABELS.vehicleType.column.code,
  [C.NAME]: UI_LABELS.vehicleType.column.name,
  [C.KIND]: UI_LABELS.vehicleType.column.kind,
  [C.INNER_SIZE]: UI_LABELS.vehicleType.column.innerSize,
  [C.PAYLOAD]: UI_LABELS.vehicleType.column.payload,
  [C.AVAILABLE_COUNT]: UI_LABELS.vehicleType.column.availableCount,
  [C.DOOR]: UI_LABELS.vehicleType.column.door,
  [C.GUSSET]: UI_LABELS.vehicleType.column.gusset,
  [C.STATUS]: UI_LABELS.vehicleType.column.status,
  [C.ACTIONS]: UI_LABELS.vehicleType.column.actions,
};
