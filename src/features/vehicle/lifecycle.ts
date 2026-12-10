/**
 * Trạng thái và quyền thao tác trên xe (docs 09 BR-48, XR-1). Ba trạng thái chuyển qua lại tự do, không có trạng thái
 * kết thúc và không xoá: xe không dùng nữa là Ngưng, nhật ký giữ lại. Quyền theo mã từ `/identity/me/permissions`.
 * UI-only — Backend phải re-check (`fulfillment-vehicles:UPDATE`, và chỉ xe của kho mình — BR-48).
 *
 * Chưa chặn: xe đang ở chuyến chưa xong không được đổi trạng thái / chuyển kho (BR-48 giả định) — chờ phân xe (XR-2).
 */

import { VEHICLE_PERMISSIONS, VEHICLE_STATUS } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { Vehicle } from "./types";

export interface VehicleActor {
  can: (code: PermissionCode) => boolean;
}

/** BR-48: AVAILABLE ⇄ MAINTENANCE ⇄ INACTIVE — mỗi trạng thái tới được hai trạng thái còn lại. */
export const VEHICLE_TRANSITIONS = {
  AVAILABLE: [VEHICLE_STATUS.MAINTENANCE, VEHICLE_STATUS.INACTIVE],
  MAINTENANCE: [VEHICLE_STATUS.AVAILABLE, VEHICLE_STATUS.INACTIVE],
  INACTIVE: [VEHICLE_STATUS.AVAILABLE, VEHICLE_STATUS.MAINTENANCE],
} as const satisfies Record<Vehicle["status"], readonly Vehicle["status"][]>;

export interface VehicleActions {
  create: boolean;
  edit: boolean;
  /** Chuyển kho một bước (chốt 10/12/2026): Quản lý kho của kho hiện tại. */
  transfer: boolean;
  statusTargets: readonly Vehicle["status"][];
}

export function vehicleActions(
  row: Pick<Vehicle, "status"> | null,
  actor: VehicleActor,
): VehicleActions {
  const canUpdate = actor.can(VEHICLE_PERMISSIONS.update);
  return {
    create: canUpdate,
    edit: canUpdate && row !== null,
    transfer: canUpdate && row !== null,
    statusTargets: canUpdate && row ? VEHICLE_TRANSITIONS[row.status] : [],
  };
}
