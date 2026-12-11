/**
 * Mock phân xe & tài xế — ứng viên lấy từ danh mục xe / hồ sơ tài xế của mock P1 (`mock-routes-vehicles`, `mock-routes-drivers`)
 * và xe / tài xế đang bị chuyến giữ (docs 09 BR-42, BR-48, BR-49). ASSUMPTION (mock): danh mục kho của mock chuyến xe (mock-data)
 * khác danh mục kho của mock xe / tài xế, nên mock chỉ so loại xe, không so kho.
 */

import { mockDriverProfiles } from "./mock-routes-drivers";
import { mockFleetVehicles } from "./mock-routes-vehicles";

import type { DispatchState, MockLoad } from "./mock-dispatch-store";
import type { TripHold } from "./mock-trip-holds";

/** Chuyến đang giữ xe / tài xế: ASSIGNED hoặc DISPATCHED có phân xe (BR-49 — rảnh lại khi COMPLETED / CANCELLED / bỏ phân). */
export function holdsOf(state: DispatchState): TripHold[] {
  return [...state.loads.values()]
    .filter(
      (load) => (load.status === "ASSIGNED" || load.status === "DISPATCHED") && load.assignment,
    )
    .map((load) => ({
      loadId: load.loadId,
      code: load.code,
      vehicleId: load.assignment?.vehicleId ?? null,
      driverUserId: load.assignment?.driverUserId ?? null,
    }));
}

/** Xe chọn được: AVAILABLE, đúng loại xe của kế hoạch (BR-42). */
export function eligibleVehicles(load: MockLoad) {
  return mockFleetVehicles().filter(
    (v) => v.status === "AVAILABLE" && v.vehicleTypeCode === load.ftl.vehicleTypeCode,
  );
}

/** Tài xế chọn được: hồ sơ ACTIVE, tài khoản active, không lệch kho (BR-48). */
export function eligibleDrivers() {
  return mockDriverProfiles().filter(
    (d) => d.status === "ACTIVE" && d.userActive && !d.warehouseMismatch,
  );
}

/** Tài xế đã phân còn hợp lệ không — kiểm lại lúc in bộ chứng từ / bàn giao (hợp đồng P2 `LOAD_DRIVER_NOT_ELIGIBLE`). */
export function driverStillEligible(userId: string): boolean {
  return eligibleDrivers().some((d) => d.userId === userId);
}

/** Chuyến khác (không phải `load`) đang giữ xe / tài xế. */
export const heldElsewhere = (
  state: DispatchState,
  load: MockLoad,
  match: (hold: TripHold) => boolean,
): TripHold | undefined =>
  holdsOf(state).find((hold) => hold.loadId !== load.loadId && match(hold));
