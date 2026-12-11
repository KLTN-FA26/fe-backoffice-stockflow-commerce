/**
 * Trạng thái và quyền thao tác trên hồ sơ tài xế (docs 09 §3 `DriverProfile`, BR-48; kế hoạch P1 q5). Hai trạng thái
 * chuyển qua lại, không có trạng thái kết thúc và không xoá: tài xế nghỉ là Ngưng, nhật ký giữ lại. Quyền theo mã từ
 * `/identity/me/permissions`, không theo tên vai trò. UI-only — Backend phải re-check (`fulfillment-drivers:UPDATE`, và
 * chỉ hồ sơ của kho mình — BR-48).
 *
 * Chưa chặn: tài xế đang ở chuyến chưa xong không được Ngưng / chuyển kho — Phần 2 (phân xe & tài xế).
 */

import { DRIVER_PERMISSIONS, DRIVER_STATUS } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { Driver } from "./types";

export interface DriverActor {
  can: (code: PermissionCode) => boolean;
}

/** BR-48: ACTIVE ⇄ INACTIVE (Ngưng cần lý do — BE `DriverStatusRequest`). */
export const DRIVER_TRANSITIONS = {
  ACTIVE: [DRIVER_STATUS.INACTIVE],
  INACTIVE: [DRIVER_STATUS.ACTIVE],
} as const satisfies Record<Driver["status"], readonly Driver["status"][]>;

export interface DriverActions {
  create: boolean;
  edit: boolean;
  /** Chuyển kho (q5): Quản lý kho của kho hiện tại; kho đích phải nằm trong kho được gán của tài khoản. */
  transfer: boolean;
  statusTargets: readonly Driver["status"][];
}

export function driverActions(
  row: Pick<Driver, "status"> | null,
  actor: DriverActor,
): DriverActions {
  const canUpdate = actor.can(DRIVER_PERMISSIONS.update);
  return {
    create: canUpdate,
    edit: canUpdate && row !== null,
    transfer: canUpdate && row !== null,
    statusTargets: canUpdate && row ? DRIVER_TRANSITIONS[row.status] : [],
  };
}

/** Ngưng bắt buộc lý do (BE `DriverStatusRequest.reason`, ≤ 500); cho làm lại thì không. */
export const statusNeedsReason = (target: Driver["status"]): boolean =>
  target === DRIVER_STATUS.INACTIVE;
