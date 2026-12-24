/**
 * Quyền thao tác trên xưởng in — theo mã quyền, không theo tên vai trò. ACTIVE ⇄ INACTIVE hai chiều, không có xoá; ngừng
 * dùng không bị chặn vì còn việc (BE `WorkshopService`): đơn đang mở vẫn làm tiếp.
 * UI-only — Backend phải re-check (`@RequiresPermission` workshops CREATE / UPDATE).
 */

import { WORKSHOP_PERMISSIONS } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { Workshop } from "./types";

export interface WorkshopActions {
  read: boolean;
  create: boolean;
  edit: boolean;
}

export const workshopActions = (can: (code: PermissionCode) => boolean): WorkshopActions => ({
  read: can(WORKSHOP_PERMISSIONS.read),
  create: can(WORKSHOP_PERMISSIONS.create),
  edit: can(WORKSHOP_PERMISSIONS.update),
});

export type WorkshopStatusChange = "deactivate" | "activate";

/** Việc đổi trạng thái có thể làm từ trạng thái hiện tại. */
export const statusChangeOf = (workshop: Pick<Workshop, "status">): WorkshopStatusChange =>
  workshop.status === "ACTIVE" ? "deactivate" : "activate";
