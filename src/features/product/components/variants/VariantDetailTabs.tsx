"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { PRODUCT_PERMISSIONS, UI_LABELS, VARIANT_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { DETAIL_CARD_CLASS, DetailSection } from "@/components/shared/DetailSection";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { isCustomerOwnedSku } from "../../variant-schemas";
import { VariantCartonSpec } from "./VariantCartonSpec";
import { VariantDescription } from "./VariantDescription";
import { VariantDescriptiveValues } from "./VariantDescriptiveValues";
import { VariantStorefrontSection } from "./VariantStorefrontSection";

import type { Variant } from "../../variant-schemas";

const TEXT = UI_LABELS.product.variants.detail;
const TABS = ["carton", "description", "storefront"] as const;
const ID_PREFIX = "variant-detail";

/**
 * Các nhóm ít dùng hằng ngày của quy cách, dưới dữ liệu chính (tab trên URL `?tab=`, state-persistence.md): quy cách
 * thùng, mô tả và thông số, trang trên cửa hàng. Mọi tab đều được dựng sẵn, chỉ ẩn: chuyển tab không làm mất mô tả đang
 * soạn dở. SKU riêng của khách không có thùng và không có trang cửa hàng của chính nó.
 */
export function VariantDetailTabs({
  productId,
  variant,
  acceptsChanges,
}: {
  productId: string;
  variant: Variant;
  /** Sản phẩm chưa ngừng kinh doanh: quy cách mới sửa được (BE 409). */
  acceptsChanges: boolean;
}) {
  const can = usePermissionChecker();
  // Đơn vị tính / thùng, thông số: `product-products`; mô tả: `product-variants`. UI-only — BE re-check.
  const canRead = can(PRODUCT_PERMISSIONS.read);
  const canUpdate = can(PRODUCT_PERMISSIONS.update) && acceptsChanges;
  const { variantId } = variant;
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS));
  const tabs = isCustomerOwnedSku(variant) ? (["description"] as const) : TABS;
  const current = tabs.find((value) => value === tab) ?? tabs[0];

  return (
    <div>
      <PageTabs
        tabs={tabs.map((value) => ({ value, label: TEXT.tabs[value] }))}
        value={current}
        onChange={(next) => void setTab(next === tabs[0] ? null : next)}
        idPrefix={ID_PREFIX}
        ariaLabel={TEXT.tabs.aria}
      />
      {tabs.map((value) => (
        <PageTabPanel key={value} idPrefix={ID_PREFIX} value={value} hidden={value !== current}>
          {value === "carton" && (
            <div className={DETAIL_CARD_CLASS}>
              <VariantCartonSpec
                productId={productId}
                variantId={variantId}
                canRead={canRead}
                // BE `SkuUnitService.editableSku`: 409 khi sản phẩm ngừng kinh doanh, quy cách ngừng dùng
                canEdit={canRead && canUpdate && variant.status !== "OBSOLETE"}
                open
              />
            </div>
          )}
          {value === "description" && (
            <div className="space-y-5">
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
                  variantId={variantId}
                  canRead={canRead}
                  canEdit={canUpdate}
                />
              </DetailSection>
            </div>
          )}
          {/* Mỗi quy cách là một trang trên cửa hàng (kltn-docs 13 chốt lại 2026-12-02) */}
          {value === "storefront" && (
            <VariantStorefrontSection productId={productId} variantId={variantId} />
          )}
        </PageTabPanel>
      ))}
    </div>
  );
}
