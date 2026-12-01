import { PAGE_SIZE } from "@/constants";

/** Trạng thái lọc hàng chờ — `PackStatus` BE; bỏ trống = mọi đơn đang chờ (BE `QUEUED`). */
export const QUEUE_STATUS_VALUES = ["PENDING", "IN_PROGRESS"] as const;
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
