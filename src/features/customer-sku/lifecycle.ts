/** Bảng chuyển trạng thái dùng chung với trang khách hàng nên nằm ở `lib/domain`; ở đây là các bước hiện trên hồ sơ. */

import { customerSkuActions } from "@/lib/domain/customer-sku-lifecycle";

import { isSellable } from "./selectors";

import type { CustomerSkuStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { CustomerSkuAction } from "@/lib/domain/customer-sku-lifecycle";
import type { CustomerSkuItem } from "./types";

export { CUSTOMER_SKU_TRANSITIONS, customerSkuActions } from "@/lib/domain/customer-sku-lifecycle";

export interface AllowedCustomerSkuAction {
  action: CustomerSkuAction;
  /** Vẫn hiện nhưng chưa bấm được: docs 01 §5.2 — kích hoạt lại cần sản phẩm và quy cách gốc đang xuất bản. */
  locked: boolean;
}

/** UI-only — Backend phải re-check. */
export function allowedCustomerSkuActions(
  item: CustomerSkuItem,
  can: (code: PermissionCode) => boolean,
): readonly AllowedCustomerSkuAction[] {
  return customerSkuActions(item.status, can).map((action) => ({
    action,
    locked: action === "activate" && !isSellable(item),
  }));
}

/**
 * Các bước hiện trên hồ sơ (docs 01 §5.2). SKU đã ngừng dùng chỉ kể hai đầu chắc chắn đã qua: ngừng dùng được từ cả hai
 * trạng thái và máy chủ không giữ mốc tạm chặn, nên không tô "đã qua" cho bước không có dấu vết.
 */
export function customerSkuSteps(status: CustomerSkuStatus): {
  steps: readonly CustomerSkuStatus[];
  current: number;
} {
  const steps: readonly CustomerSkuStatus[] =
    status === "OBSOLETE" ? ["ACTIVE", "OBSOLETE"] : ["ACTIVE", "BLOCKED", "OBSOLETE"];
  return { steps, current: steps.indexOf(status) };
}
