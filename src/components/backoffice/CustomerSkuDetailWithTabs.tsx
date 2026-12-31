"use client";

import { useState } from "react";

import {
  COST_SHEET_PERMISSIONS,
  CUSTOMER_HISTORY_PERMISSIONS,
  CUSTOMER_SKU_PAGE_LABELS,
  INVENTORY_OVERVIEW_PERMISSIONS,
  INVENTORY_PERMISSIONS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { SkuCostSheets } from "@/features/cost-sheet";
import { SkuLastSold } from "@/features/customer-history";
import { CustomerSkuDetail } from "@/features/customer-sku";
import { SkuMovementsSection, SkuStockSections } from "@/features/inventory";

import { SkuDesignFiles, SkuDesignViewer } from "./design-artwork/SkuDesignSlots";

import type { CustomerSkuItem, CustomerSkuTab } from "@/features/customer-sku";

const L = CUSTOMER_SKU_PAGE_LABELS.detail;

/**
 * Lớp ghép chi tiết SKU khách: tồn kho, giá vốn và giá đã bán là của module khác nên đưa vào đây dưới dạng tab
 * (feature-architecture.md); bản 2D / 3D và file thiết kế cũng vậy. Tab chỉ có khi người xem đọc được dữ liệu của nó —
 * không gửi request rồi mới ẩn; UI-only, Backend phải re-check.
 */
export function CustomerSkuDetailWithTabs({ id }: { id: string }) {
  const can = usePermissionChecker();
  // Kho chọn ở tab "Tồn kho" vẫn lọc tab "Giữ chỗ"
  const [warehouseCode, setWarehouseCode] = useState<string | null>(null);
  const warehouse = { code: warehouseCode, set: setWarehouseCode };
  const tabsOf = ({ sku, ownerCustomerId }: CustomerSkuItem): CustomerSkuTab[] => {
    const tabs: (CustomerSkuTab | false)[] = [
      can(INVENTORY_OVERVIEW_PERMISSIONS.stockRead) && {
        value: "stock",
        label: L.stock,
        content: <SkuStockSections sku={sku} part="stock" warehouse={warehouse} />,
      },
      can(INVENTORY_OVERVIEW_PERMISSIONS.reservationRead) && {
        value: "reservations",
        label: L.reservations,
        content: <SkuStockSections sku={sku} part="reservations" warehouse={warehouse} />,
      },
      can(INVENTORY_PERMISSIONS.movementRead) && {
        value: "movements",
        label: L.movements,
        content: <SkuMovementsSection sku={sku} />,
      },
      // Mỗi dòng mở bảng giá vốn nên cần cả quyền mở trang đó
      can(COST_SHEET_PERMISSIONS.read) &&
        can(COST_SHEET_PERMISSIONS.viewPage) && {
          value: "costs",
          label: L.costs,
          content: <SkuCostSheets sku={sku} />,
        },
      can(CUSTOMER_HISTORY_PERMISSIONS.read) && {
        value: "last-sold",
        label: L.lastSold,
        content: <SkuLastSold customerId={ownerCustomerId} sku={sku} />,
      },
    ];
    return tabs.filter((tab): tab is CustomerSkuTab => tab !== false);
  };
  return (
    <CustomerSkuDetail
      id={id}
      tabsOf={tabsOf}
      viewerOf={(item) => <SkuDesignViewer item={item} />}
      filesOf={(item) => <SkuDesignFiles item={item} />}
    />
  );
}
