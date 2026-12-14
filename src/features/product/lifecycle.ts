/**
 * Product — lifecycle & action-gating.
 *
 * Source: docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới). Quy cách: `variant-lifecycle.ts`.
 *
 *   Draft → Published (xuất bản) | Discontinued
 *   Published → Unpublished (ngừng xuất bản, lý do bắt buộc) | Discontinued
 *   Unpublished → Published (xuất bản lại) | Discontinued
 *   Discontinued: cuối.
 *
 * Không còn gửi duyệt / duyệt / từ chối, không còn bốn mắt khi duyệt sản phẩm, không còn tạm ngưng / tiếp tục.
 * Mọi chuyển trạng thái là `product-products:APPROVE` (Quản lý kinh doanh, System Admin — docs 01 §2).
 */

import { PRODUCT_LIFECYCLE_LABELS, PRODUCT_PERMISSIONS } from "@/constants";

import { allowedTransitions, canTransition, isTerminal } from "@/lib/domain/lifecycle";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ProductStatus } from "./types";

export { allowedTransitions, canTransition, isTerminal };

const L = PRODUCT_LIFECYCLE_LABELS;

/** "UNKNOWN" là trạng thái BE chưa biết — không có chuyển tiếp. */
export type BackendProductStatus = Exclude<ProductStatus, "UNKNOWN">;

/** BE `ProductStatus#canTransitionTo` — docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới). */
export const PRODUCT_TRANSITIONS: Record<BackendProductStatus, readonly BackendProductStatus[]> = {
  Draft: ["Published", "Discontinued"],
  Published: ["Unpublished", "Discontinued"],
  Unpublished: ["Published", "Discontinued"],
  // BR-14 (docs 01): ngừng kinh doanh là cuối — không trạng thái nào sau nó
  Discontinued: [],
};

export type ProductTransition = "publish" | "unpublish" | "discontinue" | "delete";

export interface ProductAction {
  readonly code: ProductTransition;
  readonly label: string;
  readonly permission: PermissionCode;
  readonly fromStatuses: readonly ProductStatus[];
  readonly targetStatus?: ProductStatus;
  readonly transition: ProductTransition;
  readonly destructive?: boolean;
}

export const PRODUCT_ACTIONS: readonly ProductAction[] = [
  // Docs 01 §4.5: xuất bản Nháp — kiểm thương hiệu, nhóm thuế (BR-05, chốt lại 2026-12-10); không đòi quy cách nào đã xuất bản.
  {
    code: "publish",
    label: L.publish,
    permission: PRODUCT_PERMISSIONS.approve,
    fromStatuses: ["Draft", "Unpublished"],
    targetStatus: "Published",
    transition: "publish",
  },
  // Docs 01 §4.9 bước 1: ngừng xuất bản cần lý do (≤ 500); quy cách Published ngừng theo "do sản phẩm".
  {
    code: "unpublish",
    label: L.unpublish,
    permission: PRODUCT_PERMISSIONS.approve,
    fromStatuses: ["Published"],
    targetStatus: "Unpublished",
    transition: "unpublish",
  },
  // Docs 01 §5.1 / BR-14: từ Nháp / Đã xuất bản / Ngừng xuất bản; cảnh báo chứng từ còn mở, không chặn.
  {
    code: "discontinue",
    label: L.discontinue,
    permission: PRODUCT_PERMISSIONS.approve,
    fromStatuses: ["Draft", "Published", "Unpublished"],
    targetStatus: "Discontinued",
    transition: "discontinue",
    destructive: true,
  },
  // BR-02 (docs 01): chỉ xoá sản phẩm Nháp; BE `Product.requireDeletable`. Quyền DELETE riêng.
  {
    code: "delete",
    label: L.delete,
    permission: PRODUCT_PERMISSIONS.delete,
    fromStatuses: ["Draft"],
    transition: "delete",
    destructive: true,
  },
];

/** Thao tác được phép theo trạng thái + quyền. UI-only — Backend phải re-check (403 / 409). */
export function allowedProductActions(
  status: ProductStatus,
  can: (permission: PermissionCode) => boolean,
): readonly ProductAction[] {
  if (!isBackendProductStatus(status)) return [];
  return PRODUCT_ACTIONS.filter((action) => {
    if (!action.fromStatuses.includes(status)) return false;
    if (
      action.targetStatus &&
      (!isBackendProductStatus(action.targetStatus) ||
        !canTransition(PRODUCT_TRANSITIONS, status, action.targetStatus))
    ) {
      return false;
    }
    return can(action.permission);
  });
}

/** Nhãn hiện của nút: "Xuất bản lại" khi sản phẩm đang Ngừng xuất bản (docs 01 §4.9 bước 2). */
export function productActionLabel(action: ProductAction, status: ProductStatus): string {
  return action.transition === "publish" && status === "Unpublished" ? L.republish : action.label;
}

export function isProductTerminal(status: ProductStatus): boolean {
  return isBackendProductStatus(status) ? isTerminal(PRODUCT_TRANSITIONS, status) : false;
}

export function nextProductStatuses(status: ProductStatus): readonly ProductStatus[] {
  return isBackendProductStatus(status) ? allowedTransitions(PRODUCT_TRANSITIONS, status) : [];
}

function isBackendProductStatus(status: ProductStatus): status is BackendProductStatus {
  return status !== "UNKNOWN";
}
