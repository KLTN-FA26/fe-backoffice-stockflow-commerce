import { PAGE_SIZE } from "@/constants";

/**
 * Lọc trạng thái hàng chờ — BE `status` của `GET /fulfillment/packing-queue`: `QUEUED` = còn việc kiểm (chờ bắt đầu +
 * đang kiểm), hoặc một `PackStatus`. Bỏ trống trên URL = "Tất cả" (BE `ALL`, kể cả phiên đã kiểm xong): mọi danh sách mở
 * ở Tất cả, đơn vừa thao tác ở trên cùng (owner WF04).
 */
export const QUEUE_STATUS_VALUES = ["QUEUED", "PENDING", "IN_PROGRESS", "COMPLETED"] as const;
/** Tham số `status` gửi BE khi URL không chọn trạng thái nào. */
export const QUEUE_STATUS_ALL = "ALL";
export type QueueStatus = (typeof QUEUE_STATUS_VALUES)[number];

/** Sở thích hiển thị (localStorage qua usePageConfig) — trang và bộ lọc nằm trên URL. */
export interface QueueConfig {
  pageSize: number;
}

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

export const DEFAULT_QUEUE_CONFIG: QueueConfig = { pageSize: PAGE_SIZE.md };

export function mergeQueueConfig(stored: Partial<QueueConfig>, fallback: QueueConfig): QueueConfig {
  return {
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}

/** Cột hàng chờ (key trùng `buildQueueColumns`). Đơn hàng (link sang trạm) và Thao tác luôn hiện (data-table-mode-a §4.2). */
export const QUEUE_COLUMNS = [
  "order",
  "pickedAt",
  "picker",
  "starter",
  "status",
  "cartons",
  "shipments",
  "actions",
] as const;
export type QueueColumn = (typeof QUEUE_COLUMNS)[number];
export const LOCKED_QUEUE_COLUMNS: readonly QueueColumn[] = ["order", "actions"];
