import { PRODUCT_PERMISSIONS } from "@/constants/permissions";

import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { VariantDetailWithPrint } from "@/components/backoffice/VariantDetailWithPrint";

export default async function VariantByIdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    // Cùng quyền với trang chi tiết quy cách dưới sản phẩm; từng mục tự xét quyền sửa.
    <PermissionBoundary permissions={[PRODUCT_PERMISSIONS.viewPage, PRODUCT_PERMISSIONS.read]}>
      <VariantDetailWithPrint variantId={id} />
    </PermissionBoundary>
  );
}
