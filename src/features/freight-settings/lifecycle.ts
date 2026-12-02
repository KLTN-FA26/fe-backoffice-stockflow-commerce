/**
 * Tham số vận chuyển không có vòng đời trạng thái (một dòng tham số, sửa đè, có nhật ký) — chỉ có action-gating theo mã quyền
 * (QUYET-DINH VC-13; HOP-DONG-API §2.1 `V20270203000130`; BE #569 bỏ ngân sách / ngưỡng duyệt):
 * - xem công tắc ghép đơn: `fulfillment-consolidation-settings:READ`; bật / tắt: `:UPDATE` (Quản trị hệ thống).
 * UI-only — Backend phải re-check (VC-13).
 */

import { CONSOLIDATION_SETTING_PERMISSIONS } from "@/constants/permissions";

import type { PermissionCode } from "@/lib/auth";

export type FreightSettingAction = "readSwitch" | "editSwitch";

export function allowedSettingActions(
  can: (code: PermissionCode) => boolean,
): FreightSettingAction[] {
  const actions: FreightSettingAction[] = [];
  // Backend phải re-check (VC-13)
  if (can(CONSOLIDATION_SETTING_PERMISSIONS.read)) actions.push("readSwitch");
  if (can(CONSOLIDATION_SETTING_PERMISSIONS.update)) actions.push("editSwitch");
  return actions;
}
