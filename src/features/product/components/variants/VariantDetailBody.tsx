"use client";

import { useState } from "react";

import {
  ADMIN_ROUTES,
  CUSTOMIZATION_TEMPLATE_PERMISSIONS,
  UI_LABELS,
  VARIANT_STATUS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { Notice } from "@/components/shared/Notice";

import { mediaCapabilities } from "../../product-capabilities";
import { isCustomerOwnedSku } from "../../variant-schemas";
import { VariantCustomerSkus } from "./VariantCustomerSkus";
import { VariantDetailTabs } from "./VariantDetailTabs";
import { VariantFormDialog } from "./VariantFormDialog";
import { VariantMediaGallery } from "./VariantMediaGallery";
import { VariantObjectHeader } from "./VariantObjectHeader";
import { VariantProfile } from "./VariantProfile";

import type { ReactNode } from "react";
import type { Variant } from "../../variant-schemas";

/** Mục "Quy cách in" của quy cách: do trang đưa vào, vì `product` không import `print-method` (feature-architecture.md). */
export type VariantPrintSlot = (target: {
  sku: string;
  /** Trang cấu hình in; null = người xem không có quyền đọc cấu hình in. */
  configHref: string | null;
}) => ReactNode;

/**
 * Trang chi tiết một quy cách, cùng thứ tự với trang sản phẩm: đầu trang → khung hồ sơ → ảnh → quy cách in → SKU khách →
 * tab cho các nhóm ít dùng. Quy cách không có giá và không có thông tin mua hàng (docs 01 §1; BE đã bỏ
 * `.../skus/{sku}/base-price` và `.../variants/{id}/purchasing`).
 */
export function VariantDetailBody({
  productId,
  productName,
  variant,
  productPublished,
  acceptsChanges,
  customizable,
  printSlot,
}: {
  productId: string;
  productName: string;
  variant: Variant;
  productPublished: boolean;
  /** Sản phẩm chưa ngừng kinh doanh: quy cách và ảnh mới sửa được (BE 409). */
  acceptsChanges: boolean;
  /** Sản phẩm in theo mẫu (`kind` CUSTOMIZABLE): chỉ khi đó quy cách có quy cách in và SKU khách. */
  customizable: boolean;
  printSlot?: VariantPrintSlot;
}) {
  const can = usePermissionChecker();
  const [editing, setEditing] = useState(false);
  const { variantId } = variant;
  const media = mediaCapabilities(
    { acceptsChanges, published: productPublished },
    can,
    variant.status === VARIANT_STATUS.OBSOLETE,
  );
  // SKU riêng của khách: không có quy cách in, thùng và SKU khách của chính nó (docs 01 §4.10, BR-21: chỉ quy cách)
  const ownedSku = isCustomerOwnedSku(variant);
  const printable = customizable && !ownedSku;

  return (
    <>
      <VariantObjectHeader
        productId={productId}
        variant={variant}
        productPublished={productPublished}
        acceptsChanges={acceptsChanges}
      />
      {ownedSku && (
        <Notice tone="info" className="mb-4">
          {UI_LABELS.product.variants.customerSkuHint}
        </Notice>
      )}
      <VariantProfile
        productId={productId}
        productName={productName}
        variant={variant}
        acceptsChanges={acceptsChanges}
        customizable={customizable}
        onEdit={() => setEditing(true)}
      />
      <div className="space-y-6">
        <VariantMediaGallery
          title={UI_LABELS.product.variants.detail.media}
          productId={productId}
          variantId={variantId}
          canUpload={media.upload}
          canManage={media.manage}
          canPublish={media.publish}
          canWithdraw={media.withdraw}
        />
        {printable &&
          printSlot?.({
            sku: variant.sku,
            configHref: can(CUSTOMIZATION_TEMPLATE_PERMISSIONS.read)
              ? ADMIN_ROUTES.products.printConfig(productId, variantId)
              : null,
          })}
        {printable && (
          <VariantCustomerSkus
            productId={productId}
            variant={variant}
            productPublished={productPublished}
          />
        )}
        <VariantDetailTabs
          productId={productId}
          variant={variant}
          acceptsChanges={acceptsChanges}
        />
      </div>
      <VariantFormDialog
        productId={productId}
        variant={variant}
        open={editing}
        onOpenChange={setEditing}
      />
    </>
  );
}
