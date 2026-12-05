"use client";

import { useState } from "react";

import {
  ADMIN_ROUTES,
  CUSTOMIZATION_TEMPLATE_PERMISSIONS,
  PRODUCT_PERMISSIONS,
  UI_LABELS,
  VARIANT_PERMISSIONS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { DetailSection } from "@/components/shared/DetailSection";

import { mediaCapabilities } from "../../product-capabilities";
import { VariantCartonSpec } from "./VariantCartonSpec";
import { VariantDescription } from "./VariantDescription";
import { VariantDescriptiveValues } from "./VariantDescriptiveValues";
import { VariantFormDialog } from "./VariantFormDialog";
import { VariantMediaGallery } from "./VariantMediaGallery";
import { VariantOverview } from "./VariantOverview";
import { VariantPrintConfigLink } from "./VariantPrintConfigLink";
import { VariantStorefrontSection } from "./VariantStorefrontSection";

import { isCustomerOwnedSku } from "../../variant-schemas";

import type { Variant } from "../../variant-schemas";

const TEXT = UI_LABELS.product.variants.detail;

/**
 * Nội dung trang chi tiết một biến thể (quy cách): thông tin chung, logistics & quy cách thùng (đơn vị tính của SKU),
 * mô tả, thông số mô tả, ảnh, cấu hình in. Quy cách không có giá và không có thông tin mua hàng (docs 01 §1 "Sản phẩm, quy cách và SKU
 * riêng"; BE đã bỏ `.../skus/{sku}/base-price` và `.../variants/{id}/purchasing`).
 */
export function VariantDetailBody({
  productId,
  variant,
  productPublished,
  acceptsChanges,
  customizable,
}: {
  productId: string;
  variant: Variant;
  productPublished: boolean;
  /** Không chờ duyệt, không ngừng kinh doanh: biến thể và ảnh mới sửa được (BE 409). */
  acceptsChanges: boolean;
  /** Sản phẩm tuỳ chỉnh / in ấn (`kind` CUSTOMIZABLE): chỉ khi đó biến thể có cấu hình in. */
  customizable: boolean;
}) {
  const can = usePermissionChecker();
  // Biến thể: `product-variants:UPDATE`; đơn vị tính / thùng, ảnh: `product-products`. UI-only — BE re-check.
  const canUpdate = can(PRODUCT_PERMISSIONS.update);
  const [editing, setEditing] = useState(false);
  const obsolete = variant.status === "OBSOLETE";
  const media = mediaCapabilities({ acceptsChanges, published: productPublished }, can, obsolete);
  // SKU riêng của khách: không có cấu hình in riêng (docs 01 §4.10, BR-21 — chỉ quy cách)
  const ownedSku = isCustomerOwnedSku(variant);

  return (
    <div className="space-y-5">
      {ownedSku && (
        <p className="text-ink-tertiary text-xs">{UI_LABELS.product.variants.customerSkuHint}</p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <DetailSection title={TEXT.general}>
          <VariantOverview
            productId={productId}
            variant={variant}
            productPublished={productPublished}
            acceptsChanges={acceptsChanges}
            onEdit={() => setEditing(true)}
          />
        </DetailSection>

        {/* Chỉ quy cách gốc có thùng (BE #490); SKU riêng đóng theo thùng của quy cách gốc */}
        {!ownedSku && (
          <DetailSection title={UI_LABELS.cartonSpec.title}>
            <VariantCartonSpec
              productId={productId}
              variantId={variant.variantId}
              canRead={can(PRODUCT_PERMISSIONS.read)}
              // BE `SkuUnitService.editableSku`: 409 khi sản phẩm chờ duyệt / ngừng kinh doanh, biến thể ngừng
              canEdit={can(PRODUCT_PERMISSIONS.read) && canUpdate && acceptsChanges && !obsolete}
              open
            />
          </DetailSection>
        )}
      </div>

      {customizable && !ownedSku && can(CUSTOMIZATION_TEMPLATE_PERMISSIONS.read) && (
        <VariantPrintConfigLink
          href={ADMIN_ROUTES.products.printConfig(productId, variant.variantId)}
        />
      )}

      {/* Mỗi quy cách là một trang trên cửa hàng (kltn-docs 13 chốt lại 2026-12-02); SKU riêng thì không. */}
      {!ownedSku && (
        <VariantStorefrontSection productId={productId} variantId={variant.variantId} />
      )}

      <DetailSection title={TEXT.description}>
        <VariantDescription
          productId={productId}
          variant={variant}
          // BE `ProductVariantService.describe`: `product-variants:UPDATE`, sản phẩm nhận thay đổi
          canEdit={can(VARIANT_PERMISSIONS.update) && acceptsChanges}
        />
      </DetailSection>

      {/* Thông số mô tả là của từng quy cách (kltn-docs 13 chốt lại 2026-12-04) */}
      <DetailSection title={TEXT.descriptiveValues}>
        <VariantDescriptiveValues
          productId={productId}
          variantId={variant.variantId}
          canRead={can(PRODUCT_PERMISSIONS.read)}
          canEdit={canUpdate && acceptsChanges}
        />
      </DetailSection>

      <VariantMediaGallery
        title={TEXT.media}
        productId={productId}
        variantId={variant.variantId}
        canUpload={media.upload}
        canManage={media.manage}
        canPublish={media.publish}
        canWithdraw={media.withdraw}
      />

      <VariantFormDialog
        productId={productId}
        variant={variant}
        open={editing}
        onOpenChange={setEditing}
      />
    </div>
  );
}
