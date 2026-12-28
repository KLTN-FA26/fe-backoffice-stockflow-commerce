import { VARIANT_PERMISSIONS } from "@/constants/permissions";

import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { CustomerSkuList } from "@/features/customer-sku";

/** SKU riêng của mọi khách (docs 01 §4.8, chốt lại 2026-12-28) — BE `GET /customer-skus/listing`. */
export default function CustomerSkusPage() {
  return (
    <PermissionBoundary permissions={[VARIANT_PERMISSIONS.read]}>
      <CustomerSkuList />
    </PermissionBoundary>
  );
}
