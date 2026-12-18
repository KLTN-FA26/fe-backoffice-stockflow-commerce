/**
 * Thao tác trên cách in (FE-02 §B1, §6; FE-01 luật 19): không xoá, chỉ bật / tắt; tắt không bao giờ bị từ chối vì đang
 * dùng. Tạo / sửa / bật tắt: Quản lý KD, Điều phối sản xuất (quyết định 14/12/2026), Quản trị; Sale chỉ xem.
 * UI-only — Backend phải re-check (`@RequiresPermission product-print-methods:CREATE / UPDATE`).
 */

import { PRINT_METHOD_PERMISSIONS } from "@/constants";

import type { PrintMethodStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";

export const PRINT_METHOD_TRANSITIONS: Readonly<Record<PrintMethodStatus, readonly PrintMethodStatus[]>> = {
  ACTIVE: ["INACTIVE"],
  INACTIVE: ["ACTIVE"],
};

export interface PrintMethodActions {
  read: boolean;
  create: boolean;
  edit: boolean;
  /** `activate` / `deactivate` theo trạng thái hiện tại; null khi không có quyền. */
  toggle: "activate" | "deactivate" | null;
}

export function printMethodActions(
  can: (code: PermissionCode) => boolean,
  status?: PrintMethodStatus,
): PrintMethodActions {
  const update = can(PRINT_METHOD_PERMISSIONS.update);
  return {
    read: can(PRINT_METHOD_PERMISSIONS.read),
    create: can(PRINT_METHOD_PERMISSIONS.create),
    edit: update,
    toggle: !update || !status ? null : status === "ACTIVE" ? "deactivate" : "activate",
  };
}
