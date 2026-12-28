import { VARIANT_PERMISSIONS } from "@/constants/permissions";

import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { CustomerSkuDetailWithTabs } from "@/components/backoffice/CustomerSkuDetailWithTabs";

export default async function CustomerSkuPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PermissionBoundary permissions={[VARIANT_PERMISSIONS.read]}>
      <CustomerSkuDetailWithTabs id={id} />
    </PermissionBoundary>
  );
}
