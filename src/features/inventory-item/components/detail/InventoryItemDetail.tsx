"use client";

import { useState } from "react";

import { INVENTORY_ITEM_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { inventoryItemCapabilities } from "../../lifecycle";
import { useInventoryItem } from "../../queries";
import { ItemDetailError } from "./ItemDetailError";
import { ItemLogisticsCard } from "./ItemLogisticsCard";
import { ItemObjectHeader } from "./ItemObjectHeader";
import { ItemStockRulesCard } from "./ItemStockRulesCard";

import type { ReactNode } from "react";

export type ItemEditing = "logistics" | null;

/** Khe tồn của SKU — feature `inventory` lấp ở lớp ghép (`components/backoffice`), không import chéo feature. */
export type ItemStockSlot = (sku: string) => ReactNode;

function InventoryItemDetailContent({ id, stockSlot }: { id: string; stockSlot?: ItemStockSlot }) {
  const [editing, setEditing] = useState<ItemEditing>(null);
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE mở trang): thiếu thì không gọi API; UPDATE chỉ để hiện
  // nút Sửa. UI-only — Backend phải re-check (BE `InventoryItemController` @RequiresPermission).
  const { canRead, canEdit } = inventoryItemCapabilities(usePermissionChecker());
  const query = useInventoryItem(id, { enabled: canRead });
  // Breadcrumb hiện SKU thay vì UUID của BE
  useBreadcrumbLabel(id, query.data?.sku);

  if (!canRead) return <ItemDetailError kind="no-read" />;
  if (query.isError) {
    return (
      <ItemDetailError kind="error" error={query.error} onRetry={() => void query.refetch()} />
    );
  }
  if (query.isPending) return <PageSkeleton variant="detail" />;

  const item = query.data;
  const done = () => setEditing(null);

  return (
    // Object page ERP (backoffice-erp-ui B10): header đối tượng → khung hồ sơ (logistics, sửa được) →
    // tồn của SKU hiện thẳng (tồn theo kho, giữ chỗ, biến động) → chính sách tồn cố định (chỉ đọc).
    <div className="surface-soft surface-compact">
      <ItemObjectHeader item={item} />
      <ItemLogisticsCard
        item={item}
        editing={editing}
        canEdit={canEdit}
        onEdit={() => setEditing("logistics")}
        onDone={done}
      />
      {stockSlot && <div className="space-y-[var(--card-pad)]">{stockSlot(item.sku)}</div>}
      <ItemStockRulesCard />
    </div>
  );
}

export function InventoryItemDetail({ id, stockSlot }: { id: string; stockSlot?: ItemStockSlot }) {
  return (
    <PermissionBoundary permissions={[INVENTORY_ITEM_PERMISSIONS.viewPage]}>
      <InventoryItemDetailContent id={id} stockSlot={stockSlot} />
    </PermissionBoundary>
  );
}
