/**
 * Sản phẩm nhận thay đổi gì ở trạng thái hiện tại — gate dùng chung cho biến thể và ảnh, để
 * component không tự so chuỗi trạng thái. UI-only: Backend phải re-check và trả 409 / 403.
 */
import { PRODUCT_PERMISSIONS, PRODUCT_STATUS } from "@/constants";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ProductStatus } from "./types";

export interface ProductChangeGate {
  /**
   * BE `Product.acceptsChanges` (`ProductVariantService.requireChangeable`): mọi trạng thái trừ Ngừng kinh doanh —
   * quy cách, ảnh mới sửa được. Trạng thái FE không biết (`UNKNOWN`) → coi như không.
   */
  readonly acceptsChanges: boolean;
  /** Sản phẩm đang PUBLISHED: mới xuất bản được từng quy cách (docs 01 §5.1, chốt lại 2026-12-04). */
  readonly published: boolean;
}

export function productChangeGate(status: ProductStatus): ProductChangeGate {
  const acceptsChanges =
    status !== PRODUCT_STATUS.DISCONTINUED && status !== PRODUCT_STATUS.UNKNOWN;
  return { acceptsChanges, published: status === PRODUCT_STATUS.PUBLISHED };
}

export interface MediaCapabilities {
  /** Tải ảnh mới lên (biến thể chưa ngừng dùng). */
  readonly upload: boolean;
  /** Đặt ảnh bìa, xoá ảnh — cả khi biến thể đã ngừng dùng. */
  readonly manage: boolean;
  /** Xuất bản ảnh lên cửa hàng. */
  readonly publish: boolean;
  /** Gỡ ảnh khỏi cửa hàng. */
  readonly withdraw: boolean;
}

/**
 * Thao tác ảnh của một biến thể (BE `ProductMediaService`, `ProductMediaController`):
 * - tải lên: `product-products:UPDATE` + `requireAcceptsImages` (SP nhận thay đổi, biến thể chưa
 *   ngừng dùng);
 * - xoá / đặt ảnh bìa (`delete` / `describe`): `product-products:UPDATE` + chỉ `requireChangeable` —
 *   biến thể ngừng dùng vẫn dọn ảnh cũ được;
 * - xuất bản / gỡ: `product-products:APPROVE` + chỉ `requireChangeable` (docs 01 §5.1, chốt lại 2026-12-04: ảnh
 *   được xuất bản trước sản phẩm, vì quy cách cần ≥ 1 ảnh riêng đã xuất bản mới lên sàn được).
 */
export function mediaCapabilities(
  gate: ProductChangeGate,
  can: (permission: PermissionCode) => boolean,
  variantObsolete = false,
): MediaCapabilities {
  const canApprove = can(PRODUCT_PERMISSIONS.approve);
  const manage = gate.acceptsChanges && can(PRODUCT_PERMISSIONS.update);
  return {
    upload: manage && !variantObsolete,
    manage,
    publish: gate.acceptsChanges && canApprove,
    withdraw: gate.acceptsChanges && canApprove,
  };
}
