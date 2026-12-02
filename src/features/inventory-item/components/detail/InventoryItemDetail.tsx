"use client";

import { parseAsString, useQueryState } from "nuqs";

import { INVENTORY_ITEM_PERMISSIONS, UI_LABELS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { inventoryItemCapabilities } from "../../lifecycle";
import { useInventoryItem, useInventoryItems } from "../../queries";
import { findSummaryBySku } from "../../selectors";
import { ItemDetailError } from "./ItemDetailError";
import { ItemObjectHeader } from "./ItemObjectHeader";
import { ItemStockRulesCard } from "./ItemStockRulesCard";

import type { ReactNode } from "react";

/** Một tab của trang — feature `inventory` lấp ở lớp ghép (`components/backoffice`), không import chéo feature. */
export interface ItemTab {
  value: string;
  label: string;
  content: ReactNode;
}

/** Khe tồn của SKU: các tab tồn (chỉ tab người xem có quyền). */
export type ItemStockSlot = (sku: string) => ItemTab[];

const L = UI_LABELS.inventoryItem;
const RULES_TAB = "rules";
const ID_PREFIX = "inventory-item";

function InventoryItemDetailContent({ id, stockSlot }: { id: string; stockSlot?: ItemStockSlot }) {
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE mở trang): thiếu thì không gọi API. Không sửa ở đây — logistics sửa ở
  // biến thể sản phẩm. UI-only — Backend phải re-check (BE `InventoryItemController` @RequiresPermission).
  const { canRead } = inventoryItemCapabilities(usePermissionChecker());
  const query = useInventoryItem(id, { enabled: canRead });
  const sku = query.data?.sku;
  // shortcut: chi tiết BE chưa có sản phẩm / biến thể / khách — tra dòng danh sách theo SKU; bỏ khi BE #571 xong
  const summary = useInventoryItems({ q: sku, page: 0, size: 5 }, { enabled: Boolean(sku) });
  const [tab, setTab] = useQueryState("tab", parseAsString);
  // Breadcrumb hiện SKU thay vì UUID của BE
  useBreadcrumbLabel(id, sku);

  if (!canRead) return <ItemDetailError kind="no-read" />;
  if (query.isError) {
    return (
      <ItemDetailError kind="error" error={query.error} onRetry={() => void query.refetch()} />
    );
  }
  if (query.isPending) return <PageSkeleton variant="detail" />;

  const item = query.data;
  const tabs: ItemTab[] = [
    ...(stockSlot?.(item.sku) ?? []),
    { value: RULES_TAB, label: L.stockRules.title, content: <ItemStockRulesCard /> },
  ];
  const current = tabs.find((t) => t.value === tab) ?? tabs[0];

  return (
    // Object page ERP (backoffice-erp-ui B10): header đối tượng (SKU + sản phẩm / biến thể) → mỗi bảng là một tab
    // (tab đang chọn trên URL `?tab=`): tồn theo kho, giữ chỗ, biến động, chính sách tồn.
    <div className="surface-soft surface-compact">
      <ItemObjectHeader item={item} summary={findSummaryBySku(summary.data?.items, item.sku)} />
      <PageTabs
        tabs={tabs.map(({ value, label }) => ({ value, label }))}
        value={current.value}
        onChange={(next) => void setTab(next === tabs[0].value ? null : next)}
        idPrefix={ID_PREFIX}
        ariaLabel={L.tabsLabel}
      />
      <PageTabPanel idPrefix={ID_PREFIX} value={current.value}>
        {current.content}
      </PageTabPanel>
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
