/**
 * Vòng đời SKU riêng của khách (docs 01 §5.2; BE `CustomerSkuStatus.canTransitionTo`, `CustomerSkuLifecycleService`).
 * Trang SKU khách và trang khách hàng cùng dùng nên đặt ở `lib/domain` — feature không import chéo nhau.
 */

import { VARIANT_PERMISSIONS } from "@/constants";

import type { CustomerSkuStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";

export type CustomerSkuAction = "activate" | "block" | "obsolete";

/** Docs 01 §5.2: Đang dùng ⇄ Tạm chặn, cả hai → Ngừng dùng; Ngừng dùng là cuối. */
export const CUSTOMER_SKU_TRANSITIONS: Record<CustomerSkuStatus, readonly CustomerSkuStatus[]> = {
  ACTIVE: ["BLOCKED", "OBSOLETE"],
  BLOCKED: ["ACTIVE", "OBSOLETE"],
  OBSOLETE: [],
};

const ACTIONS: readonly {
  action: CustomerSkuAction;
  to: CustomerSkuStatus;
  permission: PermissionCode;
}[] = [
  // Docs 01 §2: Quản lý kinh doanh khoá / ngừng dùng. BE: tạm chặn `UPDATE`, kích hoạt lại / ngừng dùng `APPROVE`
  { action: "activate", to: "ACTIVE", permission: VARIANT_PERMISSIONS.approve },
  { action: "block", to: "BLOCKED", permission: VARIANT_PERMISSIONS.update },
  { action: "obsolete", to: "OBSOLETE", permission: VARIANT_PERMISSIONS.approve },
];

/** Việc làm được với một SKU riêng theo trạng thái và quyền. UI-only — Backend phải re-check. */
export function customerSkuActions(
  status: CustomerSkuStatus,
  can: (code: PermissionCode) => boolean,
): readonly CustomerSkuAction[] {
  return ACTIONS.filter(
    ({ to, permission }) => CUSTOMER_SKU_TRANSITIONS[status].includes(to) && can(permission),
  ).map(({ action }) => action);
}
