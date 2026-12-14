/**
 * Shipping — selector thuần cho chuyến xe (một xe của kế hoạch xếp xe): kiện cần dỡ, huỷ sau khi đã đặt xe (chuyến cũ). Mốc
 * hành trình: `journey.ts`. Phân xe & tài xế: `assignment-selectors.ts`.
 */

import { LOAD_STATUS } from "@/constants";

import type { Load, PendingUnload } from "./types";

/** Kiện của đơn đã huỷ còn trên xe (BE `pendingUnloads`; vắng = không có). */
export function pendingUnloadsOf(load: Pick<Load, "pendingUnloads">): readonly PendingUnload[] {
  return load.pendingUnloads ?? [];
}

/** Còn kiện phải dỡ → BE 409 LOAD_UNLOAD_PENDING khi bàn giao. */
export function hasPendingUnloads(load: Pick<Load, "pendingUnloads">): boolean {
  return pendingUnloadsOf(load).length > 0;
}

/**
 * Chuyến cũ (trước XR-2) đã huỷ nhưng xe vẫn còn đặt ở ngoài hệ thống → nhắc kho tự huỷ với bên vận chuyển (hệ thống không huỷ
 * giúp, BE #569). Chuyến mới không còn đặt xe thuê ngoài nên BE không bật cờ này.
 */
export function needsCarrierBookingCancel(
  load: Pick<Load, "status" | "carrierBookingToCancel">,
): boolean {
  return load.status === LOAD_STATUS.CANCELLED && load.carrierBookingToCancel === true;
}

/** BE gọi huỷ tự động khi xe không còn gì để chở: lý do bắt đầu bằng "auto-cancelled". */
export function isAutoCancelled(load: Pick<Load, "cancelReason">): boolean {
  return (load.cancelReason ?? "").toLowerCase().startsWith("auto-cancelled");
}
