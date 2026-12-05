import {
  PACK_SHIPMENT_API_STATUSES,
  PACK_SHIPMENT_STATUS_DISPLAY,
  PAGE_SIZE,
  SHIPMENT_COLUMNS,
} from "@/constants";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";

/** Giá trị lọc trạng thái trên URL: một trạng thái BE hoặc `ALL` (BE nhận MỘT trạng thái, bỏ trống = tất cả). */
export const SHIPMENT_STATUS_FILTERS = [...PACK_SHIPMENT_API_STATUSES, "ALL"] as const;
export type ShipmentStatusFilter = (typeof SHIPMENT_STATUS_FILTERS)[number];

/**
 * Mặc định: "Tất cả" — mọi danh sách mở ở Tất cả, hàng vừa thao tác ở trên cùng (owner WF04; "chờ xuất" là một lọc trong
 * danh sách, bấm chọn).
 */
export const DEFAULT_STATUS_FILTER: ShipmentStatusFilter = "ALL";

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

const C = SHIPMENT_COLUMNS;

/** Thứ tự cột của bảng — "Mã lô giao" và "Thao tác" luôn hiện (không ẩn được). */
export const DEFAULT_COLUMNS: string[] = [
  C.CODE,
  C.ORDER,
  C.PACKAGES,
  C.CARRIER,
  C.LOAD,
  C.STATUS,
  C.READY_AT,
  C.ACTIONS,
];

export const LOCKED_COLUMNS: string[] = [C.CODE, C.ACTIONS];

export const COLUMN_LABELS: Record<string, string> = {
  [C.CODE]: "Mã lô giao",
  [C.ORDER]: "Đơn hàng",
  [C.PACKAGES]: "Số kiện",
  [C.CARRIER]: "Hãng vận chuyển",
  [C.LOAD]: "Chuyến",
  [C.STATUS]: "Trạng thái",
  [C.READY_AT]: "Sẵn sàng xuất",
  [C.ACTIONS]: "Thao tác",
};

/** Sở thích hiển thị (localStorage qua usePageConfig) — bộ lọc và trang nằm trên URL. */
export interface ShipmentPageConfig {
  visibleColumns: string[];
  pageSize: number;
}

export const DEFAULT_CONFIG: ShipmentPageConfig = {
  visibleColumns: DEFAULT_COLUMNS,
  pageSize: PAGE_SIZE.md,
};

export function mergeStoredConfig(
  stored: Partial<ShipmentPageConfig>,
  fallback: ShipmentPageConfig,
): ShipmentPageConfig {
  // Cột lạ bị bỏ; cột khoá luôn có mặt dù cấu hình cũ thiếu
  const known = (stored.visibleColumns ?? []).filter((c) => DEFAULT_COLUMNS.includes(c));
  const visible = DEFAULT_COLUMNS.filter((c) => LOCKED_COLUMNS.includes(c) || known.includes(c));
  return {
    visibleColumns: known.length ? visible : fallback.visibleColumns,
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}

export const STATUS_FILTER_OPTIONS = PACK_SHIPMENT_API_STATUSES.map((value) => ({
  value,
  label: STATUS_LABEL_VI[PACK_SHIPMENT_STATUS_DISPLAY[value]] ?? value,
}));
