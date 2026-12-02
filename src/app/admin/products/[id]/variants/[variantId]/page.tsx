import { PRODUCT_PERMISSIONS } from "@/constants/permissions";

import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { VariantDetail } from "@/features/product/components/variants/VariantDetail";

export default async function VariantDetailPage({
  params,
}: {
  params: Promise<{ id: string; variantId: string }>;
}) {
  const { id, variantId } = await params;
  return (
    // Quyền sửa từng mục do chính mục xét (`can`); trang chỉ cần quyền xem sản phẩm như trang chi tiết.
    <PermissionBoundary permissions={[PRODUCT_PERMISSIONS.viewPage, PRODUCT_PERMISSIONS.read]}>
      <VariantDetail productId={id} variantId={variantId} />
    </PermissionBoundary>
  );
}
