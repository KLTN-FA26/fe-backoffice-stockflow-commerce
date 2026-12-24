import {
  LOAD_COLUMNS,
  LOAD_FILTER_STATUSES,
  LOAD_STATUSES,
  PAGE_SIZE,
  UI_LABELS,
} from "@/constants";
import { statusLabelVi } from "@/lib/domain/status-map";

/**
 * Giá trị lọc trạng thái trên URL: một trạng thái BE hoặc `ALL` (BE nhận MỘT trạng thái). URL cũ còn VEHICLE_BOOKED / LOADING
 * vẫn đọc được, nhưng danh sách chọn chỉ có trạng thái hiện hành (`LOAD_FILTER_STATUSES`).
 */
export const LOAD_STATUS_FILTERS = [...LOAD_STATUSES, "ALL"] as const;
export type LoadStatusFilter = (typeof LOAD_STATUS_FILTERS)[number];

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

/** Sở thích hiển thị (localStorage qua usePageConfig) — bộ lọc và trang nằm trên URL. */
export interface LoadPageConfig {
  pageSize: number;
}

export const DEFAULT_CONFIG: LoadPageConfig = { pageSize: PAGE_SIZE.md };

export function mergeStoredConfig(
  stored: Partial<LoadPageConfig>,
  fallback: LoadPageConfig,
): LoadPageConfig {
  return {
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}

const L = UI_LABELS.shipping;

/** Cột bảng theo thứ tự hiện — cũng là danh sách "Ẩn hiện cột"; mã chuyến luôn hiện. */
export const LOAD_COLUMN_KEYS = [
  LOAD_COLUMNS.CODE,
  LOAD_COLUMNS.STATUS,
  LOAD_COLUMNS.PLAN,
  LOAD_COLUMNS.ORDERS,
  LOAD_COLUMNS.VEHICLE,
  LOAD_COLUMNS.SHIPMENTS,
  LOAD_COLUMNS.PROGRESS,
  LOAD_COLUMNS.DISPATCHED_AT,
] as const;
export type LoadColumn = (typeof LOAD_COLUMN_KEYS)[number];
export const LOAD_LOCKED_COLUMNS: readonly LoadColumn[] = [LOAD_COLUMNS.CODE];
export const LOAD_COLUMN_LABELS = {
  [LOAD_COLUMNS.CODE]: "Mã chuyến",
  [LOAD_COLUMNS.PLAN]: L.ftl.planColumn,
  [LOAD_COLUMNS.ORDERS]: L.loads.ordersColumn,
  [LOAD_COLUMNS.VEHICLE]: L.field.vehiclePlate,
  [LOAD_COLUMNS.SHIPMENTS]: L.load.shipmentCount,
  [LOAD_COLUMNS.PROGRESS]: L.loads.packagesColumn,
  [LOAD_COLUMNS.STATUS]: "Trạng thái",
  [LOAD_COLUMNS.DISPATCHED_AT]: L.load.dispatchedAt,
} satisfies Record<LoadColumn, string>;
export const LOAD_COLUMNS_STORAGE_KEY = "stockflow:admin:loads:columns";

/** Nhãn theo domain `shipment` (chuyến xe): COMPLETED = "Đã về kho", không phải "Hoàn tất" chung. */
export const STATUS_FILTER_OPTIONS = LOAD_FILTER_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "shipment") ?? value,
}));
