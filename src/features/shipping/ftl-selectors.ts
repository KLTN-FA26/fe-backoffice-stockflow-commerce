/**
 * Shipping — selector thuần cho chuyến xe (một xe của kế hoạch xếp xe): kiện cần dỡ, huỷ sau khi đã đặt xe, mã vận đơn.
 */

import { LOAD_STATUS, TRACKING_MILESTONES } from "@/constants";

import type { TrackingMilestoneCode } from "@/constants";
import type { Load, LoadRow, PendingUnload } from "./types";

/** Kiện của đơn đã huỷ còn trên xe (BE `pendingUnloads`; vắng = không có). */
export function pendingUnloadsOf(load: Pick<Load, "pendingUnloads">): readonly PendingUnload[] {
  return load.pendingUnloads ?? [];
}

/** Còn kiện phải dỡ → BE 409 LOAD_UNLOAD_PENDING khi bàn giao. */
export function hasPendingUnloads(load: Pick<Load, "pendingUnloads">): boolean {
  return pendingUnloadsOf(load).length > 0;
}

/** Chuyến đã huỷ nhưng xe vẫn còn đặt ở ngoài hệ thống → nhắc kho tự huỷ với bên vận chuyển (hệ thống không huỷ giúp, BE #569). */
export function needsCarrierBookingCancel(
  load: Pick<Load, "status" | "carrierBookingToCancel">,
): boolean {
  return load.status === LOAD_STATUS.CANCELLED && load.carrierBookingToCancel === true;
}

/** BE gọi huỷ tự động khi xe không còn gì để chở: lý do bắt đầu bằng "auto-cancelled". */
export function isAutoCancelled(load: Pick<Load, "cancelReason">): boolean {
  return (load.cancelReason ?? "").toLowerCase().startsWith("auto-cancelled");
}

/** Chuyến đã có mã vận đơn (hệ thống cấp lúc đặt xe; bắt buộc trước khi ký bàn giao). */
export function hasWaybill(load: Pick<Load, "waybillNo">): boolean {
  return !!load.waybillNo;
}

/** Thứ tự hiển thị danh sách chuyến mặc định "Tất cả": chuyến đang xử lý lên đầu, đã bàn giao sau, đã huỷ cuối. */
const LOAD_LIST_RANK: Record<string, number> = {
  LOADING: 0,
  VEHICLE_BOOKED: 1,
  PLANNED: 2,
  DISPATCHED: 3,
  CANCELLED: 4,
};

/**
 * Sắp các chuyến của MỘT TRANG: đang xử lý (đang xếp, đã đặt xe, chưa đặt) trước, rồi đã bàn giao, đã huỷ cuối; trong
 * cùng nhóm giữ thứ tự BE gửi. Chỉ trong trang đang xem — BE sắp thứ tự các trang. Lọc theo một trạng thái thì không đổi gì.
 */
export function inProgressFirst<T extends Pick<LoadRow, "status">>(rows: readonly T[]): T[] {
  const rank = (row: T) => LOAD_LIST_RANK[row.status] ?? LOAD_LIST_RANK.CANCELLED ?? 4;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => rank(a.row) - rank(b.row) || a.index - b.index)
    .map(({ row }) => row);
}

/**
 * Mốc hành trình chưa ghi của chuyến (docs 09 §4.5, BR-36): mỗi loại mốc tối đa một lần mỗi chuyến — BE 409
 * TRACKING_MILESTONE_ALREADY_RECORDED. Thứ tự: đã lấy hàng rồi đang giao.
 */
export function remainingMilestones(
  load: Pick<Load, "trackingMilestones">,
): readonly TrackingMilestoneCode[] {
  const recorded = new Set((load.trackingMilestones ?? []).map((entry) => entry.milestone));
  return TRACKING_MILESTONES.filter((milestone) => !recorded.has(milestone));
}
