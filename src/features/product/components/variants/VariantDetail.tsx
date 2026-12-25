"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS, VARIANT_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { productChangeGate, useProduct, useVariants } from "@/features/product";
import { CodeText } from "@/components/shared/CodeText";
import { EmptyState } from "@/components/shared/EmptyState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatusDot } from "@/components/shared/StatusDot";

import { variantErrorMessage } from "../../variant-errors";
import { ProductLoadError } from "../ProductLoadError";
import { VariantDetailBody } from "./VariantDetailBody";

const TEXT = UI_LABELS.product.variants.detail;

/** Trang chi tiết một biến thể — thay panel trượt cũ; mở từ bảng biến thể của trang sản phẩm. */
export function VariantDetail({ productId, variantId }: { productId: string; variantId: string }) {
  const can = usePermissionChecker();
  const productQuery = useProduct(productId);
  const variantsQuery = useVariants(productId, can(VARIANT_PERMISSIONS.read));
  const product = productQuery.data;
  // Đọc từ danh sách biến thể (BE không có GET một biến thể): đổi trạng thái thì trang thấy ngay giá trị BE trả.
  const variant = variantsQuery.data?.find((v) => v.variantId === variantId);

  // Breadcrumb "Sản phẩm & SKU / <mã sản phẩm> / <SKU>" — mã thay UUID (backoffice-erp-ui B17b).
  useBreadcrumbLabel(productId, product?.code);
  useBreadcrumbLabel(variantId, variant?.sku);

  if (productQuery.isLoading || variantsQuery.isLoading) return <PageSkeleton variant="detail" />;
  if (!product) {
    return (
      <ProductLoadError error={productQuery.error} onRetry={() => void productQuery.refetch()} />
    );
  }
  if (variantsQuery.isError) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {variantErrorMessage(variantsQuery.error, "load")}
      </p>
    );
  }
  const productHref = ADMIN_ROUTES.products.detail(productId);
  if (!variant) {
    return (
      <div className="surface-soft surface-compact">
        <h1 className="sr-only">{TEXT.notFoundTitle}</h1>
        <EmptyState
          title={TEXT.notFoundTitle}
          description={TEXT.notFoundDescription}
          action={
            <Link href={productHref} className="text-accent-text text-sm hover:underline">
              {TEXT.backToProduct}
            </Link>
          }
        />
      </div>
    );
  }

  // BE `Product.acceptsChanges` / `ProductMediaService` — gate ở product-capabilities.ts.
  const gate = productChangeGate(product.status);
  return (
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={variant.name}
        status={<StatusDot domain="sku" status={variant.status} size="sm" />}
        meta={
          <>
            {/* Không qua `code` của ObjectHeader: nó rút gọn chuỗi > 13 ký tự (dành cho UUID), SKU phải đọc đủ */}
            <span className="text-ink-primary font-[family-name:var(--font-mono)] font-medium">
              {variant.sku}
            </span>
            <Link href={productHref} className="text-accent-text hover:underline">
              <CodeText>{TEXT.productLink(product.code ?? product.name)}</CodeText>
            </Link>
          </>
        }
      />
      <VariantDetailBody
        productId={productId}
        variant={variant}
        productPublished={gate.published}
        acceptsChanges={gate.acceptsChanges}
        customizable={product.type === "Customizable"}
      />
    </div>
  );
}
