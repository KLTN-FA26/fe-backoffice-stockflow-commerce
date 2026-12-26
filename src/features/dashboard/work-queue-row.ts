/** Hàng việc của "Việc của bạn" (§E2): kiểu, link và tham số của MỘT lệnh đếm BE — dùng chung cho ba hồ sơ. */

import type { PermissionCode } from "@/lib/auth";

/**
 * Trường đọc số đếm: trang cỡ 1 (`totalElements`), G-1 (`rows.totalElements` / `orderCount`), Q-7 (`count`), hoặc số
 * phần tử của một danh sách không phân trang mà màn đích cũng hiện trọn (`items` — danh sách vai trò); hai bản tóm tắt
 * của soát luồng 03/12: `total` (đợt chờ xuất kho, L7) và `drawableTotal` = `total - awaitingShippingWarehouse` (đợt
 * cần lập đơn sản xuất mà đơn đã có kho xuất — đợt chờ Sale chọn kho chưa lập được, L5/L6).
 */
export type WorkQueueCountField =
  | "totalElements"
  | "rows.totalElements"
  | "orderCount"
  | "count"
  | "items"
  | "total"
  | "drawableTotal";

export interface WorkQueueRow {
  key: string;
  label: string;
  hint?: string;
  /** Mọi mã phải có (quyền của endpoint + mã §E2 của hàng). Thiếu → hàng ẩn. */
  permissions: readonly PermissionCode[];
  /** Endpoint BE đếm. */
  path: string;
  /** Tham số BE (không gồm `page` / `size`) — cũng là query của link, trừ khi có `linkParams`. */
  params: Readonly<Record<string, string>>;
  field: WorkQueueCountField;
  /** Danh sách hàng mở. */
  route: string;
  /** Khoá URL riêng của màn đích khi khác tham số BE (chat §E2, tab hàng chờ công nợ). */
  linkParams?: Readonly<Record<string, string>>;
  /** Màn đích hỏi thêm một quyền mà lệnh đếm không cần: thiếu quyền đó thì mở danh sách này, không tới trang bị chặn. */
  otherwise?: { without: PermissionCode; route: string };
}

/**
 * Nhóm khai báo các hàng cùng một luồng (chỉ để file dễ đọc). Thẻ hiện trên trang và tiêu đề của nó do `work-areas.ts`
 * quyết định theo từng mã hàng — một nguồn duy nhất cho cách gom hàng.
 */
export interface WorkQueueCardDef {
  key: string;
  rows: readonly WorkQueueRow[];
}

/** Link của hàng: route + đúng tham số BE (hoặc khoá URL riêng đã khai). */
export function workQueueHref(row: WorkQueueRow): string {
  const query = new URLSearchParams({ ...(row.linkParams ?? row.params) }).toString();
  return query ? `${row.route}?${query}` : row.route;
}

/** Hàng đọc một endpoint không phân trang (đếm riêng, danh sách, bản tóm tắt): gửi nguyên tham số, không `page` / `size`. */
const UNPAGED_FIELDS: readonly WorkQueueCountField[] = ["count", "items", "total", "drawableTotal"];

export const isUnpagedRow = (row: Pick<WorkQueueRow, "field">): boolean =>
  UNPAGED_FIELDS.includes(row.field);

/** Tham số gửi BE: endpoint đếm riêng (Q-7) và danh sách không phân trang gửi nguyên tham số; còn lại một trang cỡ 1. */
export function workQueueRequestParams(row: WorkQueueRow): Record<string, string> {
  return isUnpagedRow(row) ? { ...row.params } : { page: "0", size: "1", ...row.params };
}

/** Hàng với màn đích người xem mở được. */
export function openableRow(row: WorkQueueRow, can: (code: PermissionCode) => boolean) {
  const { otherwise } = row;
  return otherwise && !can(otherwise.without) ? { ...row, route: otherwise.route } : row;
}

export const MINE = { responsibleToMe: "true" } as const;

export function row(
  key: string,
  label: string,
  permissions: readonly PermissionCode[],
  path: string,
  params: Readonly<Record<string, string>>,
  route: string,
  extra: Partial<Pick<WorkQueueRow, "field" | "linkParams" | "hint" | "otherwise">> = {},
): WorkQueueRow {
  return {
    key,
    label,
    permissions,
    path,
    params,
    route,
    field: extra.field ?? "totalElements",
    ...extra,
  };
}
