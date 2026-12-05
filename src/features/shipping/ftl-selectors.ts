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

/** Chuyến đã huỷ nhưng xe vẫn còn đặt ở ngoài hệ thống → nhắc kho tự huỷ với nhà xe (hệ thống không huỷ giúp, BE #569). */
export function needsCarrierBookingCancel(
  load: Pick<Load, "status" | "carrierBookingToCancel">,
): boolean {
  return load.status === LOAD_STATUS.CANCELLED && load.carrierBookingToCancel === true;
}

/** BE gọi huỷ tự động khi xe không còn gì để chở: lý do bắt đầu bằng "auto-cancelled". */
export function isAutoCancelled(load: Pick<Load, "cancelReason">): boolean {
  return (load.cancelReason ?? "").toLowerCase().startsWith("auto-cancelled");
}

/** Chuyến đã có mã vận đơn (BR-23: bắt buộc trước khi ký bàn giao). */
export function hasWaybill(load: Pick<Load, "waybillNo">): boolean {
  return !!load.waybillNo;
}

/**
 * Hãng được dùng gần nhất của một kho: hãng của chuyến đã bàn giao muộn nhất trong các chuyến đưa vào (S17-3 — hãng dùng
 * gần nhất lên đầu ô chọn). Chuyến chưa bàn giao / chưa có hãng bỏ qua; không có thì `null`.
 */
export function latestCarrierId(
  loads: readonly Pick<LoadRow, "carrierId" | "dispatchedAt">[],
): string | null {
  let best: { id: string; at: number } | null = null;
  for (const row of loads) {
    const at = row.dispatchedAt ? Date.parse(row.dispatchedAt) : Number.NaN;
    if (!row.carrierId || Number.isNaN(at)) continue;
    if (!best || at > best.at) best = { id: row.carrierId, at };
  }
  return best?.id ?? null;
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
