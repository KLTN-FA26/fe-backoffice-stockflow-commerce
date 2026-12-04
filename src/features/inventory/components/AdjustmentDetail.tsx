"use client";

import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useAdjustment } from "../queries";
import { AdjustmentActions } from "./AdjustmentActions";
import { AdjustmentProfile } from "./AdjustmentProfile";
import { InventoryError, InventoryOffline } from "./InventoryFeedback";
import { InventoryPermissionGate } from "./InventoryPermissionGate";

export function AdjustmentDetail({ id }: { id: string }) {
  return (
    <InventoryPermissionGate
      allOf={[INVENTORY_PERMISSIONS.adjustmentViewPage, INVENTORY_PERMISSIONS.adjustmentRead]}
    >
      <AdjustmentDetailContent id={id} />
    </InventoryPermissionGate>
  );
}

function AdjustmentDetailContent({ id }: { id: string }) {
  const query = useAdjustment(id);
  // Breadcrumb hiện mã phiếu thay đoạn UUID trên URL
  useBreadcrumbLabel(id, query.data?.number);
  if (query.isLoading) return <PageSkeleton variant="detail" />;
  if (query.isError)
    return <InventoryError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return null;
  const item = query.data;
  return (
    <div className="surface-soft surface-compact" aria-busy={query.isFetching}>
      <InventoryOffline />
      <AdjustmentProfile item={item} actions={<AdjustmentActions adjustment={item} />} />
    </div>
  );
}
