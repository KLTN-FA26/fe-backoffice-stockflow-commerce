/**
 * Trạng thái kệ / bin / khu vực và quyền thao tác trên bản đồ kho (docs 06 §5). Bốn trạng thái chuyển
 * qua lại tự do; ra khỏi INACTIVE đòi chỗ trên bản đồ còn trống — BE kiểm (409 LAYOUT_OVERLAP).
 * Quyền theo mã từ `/identity/me/permissions`, không theo tên vai trò. UI-only — Backend phải re-check
 * (`@RequiresPermission` warehouse-locations / warehouse-warehouses).
 */

import {
  LOCATION_STATUSES,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { DraftItem } from "./draft";
import type { LocationStatus } from "./types";

export interface WarehouseMapActor {
  can: (code: PermissionCode) => boolean;
}

/**
 * Bảng "Chuyển tiếp cho phép" docs 06 §5: Active ⇄ Blocked ⇄ Maintenance, cả ba → Inactive,
 * Inactive → Active (khi chỗ còn trống). Không có trạng thái kết thúc — kệ / khu vực không xoá (BR-04).
 */
export const LOCATION_STATUS_TRANSITIONS = {
  ACTIVE: ["BLOCKED", "MAINTENANCE", "INACTIVE"],
  BLOCKED: ["ACTIVE", "MAINTENANCE", "INACTIVE"],
  MAINTENANCE: ["ACTIVE", "BLOCKED", "INACTIVE"],
  INACTIVE: ["ACTIVE"],
} as const satisfies Record<LocationStatus, readonly LocationStatus[]>;

export interface WarehouseMapActions {
  /** Khai báo kho mới (`POST /warehouses`) — Quản lý kho / System Admin. */
  createWarehouse: boolean;
  /** Đặt địa chỉ một lần cho kho chưa có toạ độ (`POST /warehouses/{id}/address`) — `:UPDATE`. */
  setAddress: boolean;
  /** Vào chế độ sửa: vẽ zone / kệ / tầng / bin / khu vực / tường-cửa. */
  editLayout: boolean;
  /** Sửa / ngừng dùng hình đã lưu. */
  updateLayout: boolean;
  /** Xoá tường / cửa — thứ duy nhất xoá hẳn được trên bản đồ (BR-04). */
  deleteBoundary: boolean;
}

export function warehouseMapActions(actor: WarehouseMapActor): WarehouseMapActions {
  return {
    createWarehouse: actor.can(WAREHOUSE_PERMISSIONS.create),
    setAddress: actor.can(WAREHOUSE_PERMISSIONS.update),
    editLayout: actor.can(WAREHOUSE_LOCATION_PERMISSIONS.create),
    updateLayout: actor.can(WAREHOUSE_LOCATION_PERMISSIONS.update),
    deleteBoundary: actor.can(WAREHOUSE_LOCATION_PERMISSIONS.delete),
  };
}

/** Trạng thái đích của một kệ / khu vực; rỗng khi thiếu quyền cập nhật. */
export function placeStatusTargets(
  status: LocationStatus,
  actor: WarehouseMapActor,
): readonly LocationStatus[] {
  if (!actor.can(WAREHOUSE_LOCATION_PERMISSIONS.update)) return [];
  return LOCATION_STATUS_TRANSITIONS[status];
}

/** Mọi trạng thái đều có trong bảng — dùng cho test phủ đủ vòng đời. */
export const ALL_LOCATION_STATUSES = LOCATION_STATUSES;

/* ── Chế độ sửa bản đồ: phần nào của hình đang chọn được sửa ─────────── */

/** Kết quả kiểm tồn của kệ / khu vực đang chọn (BR-04, C22: không dời / ngừng vị trí còn hàng). */
export type StockState = "free" | "checking" | "stocked" | "unknown";

/**
 * Phần nào của hình đang chọn được sửa. `identity`: tên, mô tả, zone, loại (BR-13 cho phép sửa).
 * `geometry`: vị trí, kích thước, xoay, mặt lấy hàng, xoá — khoá khi vị trí còn hàng.
 */
export interface PlaceLocks {
  identity: boolean;
  geometry: boolean;
  remove: boolean;
}

export interface EditPermissions {
  /** `warehouse-locations:UPDATE` — sửa / ngừng hình đã lưu. */
  update: boolean;
  /** `warehouse-locations:DELETE` — xoá tường / cửa đã lưu. */
  delete: boolean;
}

/** UI-only — Backend phải re-check quyền (`@RequiresPermission`) và luật vị trí. */
export function placeLocks(item: DraftItem, stock: StockState, can: EditPermissions): PlaceLocks {
  if (item.id === null) return { identity: false, geometry: false, remove: false };
  const noUpdate = !can.update;
  if (item.kind === "boundary")
    return { identity: noUpdate, geometry: noUpdate, remove: !can.delete };
  const busy = stock === "stocked" || stock === "checking";
  return { identity: noUpdate, geometry: noUpdate || busy, remove: noUpdate || busy };
}

/** Vì sao không dời / đổi cỡ / xoay được hình đang chọn — để báo người dùng thay vì im lặng bỏ qua. */
export type MoveBlock = "noUpdate" | "stocked" | "checking";

/**
 * Lý do khoá hình học (`placeLocks().geometry`), `null` = dời được. BR-04 (docs 06 §6, C22): vị trí còn
 * hàng không được dời — phải chuyển hết hàng trước. UI-only — Backend phải re-check (BR-04).
 */
export function moveBlock(
  item: DraftItem,
  stock: StockState,
  can: EditPermissions,
): MoveBlock | null {
  if (!placeLocks(item, stock, can).geometry) return null;
  if (!can.update) return "noUpdate";
  return stock === "stocked" ? "stocked" : "checking";
}

/**
 * Xoá cả vùng chọn: chỉ các hình ĐÃ BIẾT không còn hàng và đủ quyền (BR-04, docs 06 §6 — BE chưa kiểm
 * tồn khi chuyển Inactive nên FE là lớp chặn). Tồn chưa kiểm xong hoặc kiểm lỗi (`unknown`) cũng bỏ
 * qua — chọn lẻ thì Inspector cảnh báo, chọn nhóm không có chỗ cảnh báo từng hình. UI-only.
 */
export function groupRemovable(
  items: readonly DraftItem[],
  stockOf: (item: DraftItem) => StockState,
  can: EditPermissions,
): DraftItem[] {
  return items.filter((item) => {
    const stock = stockOf(item);
    return stock !== "unknown" && !placeLocks(item, stock, can).remove;
  });
}
