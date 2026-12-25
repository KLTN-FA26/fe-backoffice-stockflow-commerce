import { FULFILLMENT_COLUMNS, PAGE_SIZE, STORAGE_KEYS, UI_LABELS } from "@/constants";

import type { FulfillmentScope } from "../primitives";

/** Sở thích hiển thị (localStorage qua usePageConfig) — trang nằm trên URL. */
export interface TaskPageConfig {
  visibleColumns: string[];
  pageSize: number;
}

const C = FULFILLMENT_COLUMNS;
const FIELD = UI_LABELS.fulfillment.field;

export const COLUMN_LABELS: Record<string, string> = {
  [C.TASK]: FIELD.task,
  [C.ORDER]: FIELD.order,
  [C.ASSIGNEE]: FIELD.assignee,
  [C.PICK_STATUS]: FIELD.pick,
  [C.PACK_STATUS]: UI_LABELS.cartonCheck.navTitle,
  [C.ASSIGNED_AT]: FIELD.assignedAt,
  [C.STARTED_AT]: "Bắt đầu lấy",
  [C.PICKED_AT]: "Lấy xong",
  [C.PACKED_AT]: UI_LABELS.cartonCheck.checkedAt,
  [C.ACTIONS]: UI_LABELS.fulfillment.filter.actions,
};

/** Mọi cột có thể bật ở cả hai màn; mặc định mỗi màn bật nhóm cột của công đoạn mình. */
export const ALL_COLUMNS: string[] = [
  C.TASK,
  C.PICK_STATUS,
  C.PACK_STATUS,
  C.ORDER,
  C.ASSIGNEE,
  C.ASSIGNED_AT,
  C.STARTED_AT,
  C.PICKED_AT,
  C.PACKED_AT,
  C.ACTIONS,
];

/** Mã task (link sang chi tiết) và cột thao tác — luôn hiện, công cụ ẩn hiện cột bỏ qua (data-table-mode-a §4.2). */
export const LOCKED_COLUMNS: string[] = [C.TASK, C.ACTIONS];

/** Cột hiện trong công cụ "Ẩn hiện cột" và chip `x/y` — không tính cột thao tác. */
export const DATA_COLUMNS: string[] = ALL_COLUMNS.filter((c) => c !== C.ACTIONS);

const DEFAULT_COLUMNS: Record<FulfillmentScope, string[]> = {
  // Ba cột ngày giờ cùng một giờ gán lặp nhau trên mọi dòng — mặc định chỉ "Ngày gán", hai cột kia bật khi cần
  picking: [C.TASK, C.PICK_STATUS, C.PACK_STATUS, C.ORDER, C.ASSIGNEE, C.ASSIGNED_AT, C.ACTIONS],
  packing: [
    C.TASK,
    C.PICK_STATUS,
    C.PACK_STATUS,
    C.ORDER,
    C.ASSIGNEE,
    C.PICKED_AT,
    C.PACKED_AT,
    C.ACTIONS,
  ],
};

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

export const STORAGE_KEY: Record<FulfillmentScope, string> = {
  picking: STORAGE_KEYS.adminPickingConfig,
  packing: STORAGE_KEYS.adminPackingConfig,
};

export function defaultColumns(scope: FulfillmentScope): string[] {
  return DEFAULT_COLUMNS[scope];
}

export function defaultConfig(scope: FulfillmentScope): TaskPageConfig {
  return { visibleColumns: DEFAULT_COLUMNS[scope], pageSize: PAGE_SIZE.md };
}

/**
 * Bản lưu cũ có cột đã gỡ / thiếu cột khoá / rỗng → không làm vỡ bảng: bỏ key lạ, thêm lại cột khoá, giữ thứ tự cột
 * gốc; rỗng → mặc định của màn.
 */
export function mergeStoredConfig(
  stored: Partial<TaskPageConfig>,
  fallback: TaskPageConfig,
): TaskPageConfig {
  const kept = Array.isArray(stored.visibleColumns)
    ? stored.visibleColumns.filter((c) => ALL_COLUMNS.includes(c))
    : [];
  return {
    visibleColumns: kept.length
      ? ALL_COLUMNS.filter((c) => kept.includes(c) || LOCKED_COLUMNS.includes(c))
      : fallback.visibleColumns,
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}

/** Hai tập cột giống nhau (không xét thứ tự) → cấu hình cột đang ở mặc định. */
export function sameColumns(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((column) => b.includes(column));
}
