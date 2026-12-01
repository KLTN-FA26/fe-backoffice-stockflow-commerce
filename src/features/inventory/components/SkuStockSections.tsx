"use client";

import { useState } from "react";

import { INVENTORY_OVERVIEW_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import { usePermissionChecker } from "@/lib/auth";

import { InventoryReservationsSection } from "./InventoryReservationsSection";
import { StockOverviewSection } from "./StockOverviewSection";

const { stockRead, reservationRead } = INVENTORY_OVERVIEW_PERMISSIONS;

/**
 * Tồn của một SKU: tồn theo kho (bấm kho → vị trí / lô / thùng + ATP) và giữ chỗ. Dùng chung cho trang
 * Tồn kho tổng quan và chi tiết Hồ sơ hàng tồn. Mỗi mục chỉ mount khi có quyền đọc của nó — không gửi
 * request rồi mới ẩn. Đổi SKU → caller đặt `key` để kho đã chọn và trang của mục bắt đầu lại.
 * UI-only — Backend phải re-check (@RequiresPermission, InventoryController).
 */
export function SkuStockSections({
  sku,
  fixedWarehouse,
}: {
  sku: string;
  /** Mã (prefix) kho của tab "Kho": chỉ số của kho này, mở sẵn vị trí / lô của kho, giữ chỗ chỉ của kho. */
  fixedWarehouse?: string;
}) {
  const can = usePermissionChecker();
  const [warehouseCode, setWarehouseCode] = useState<string | null>(fixedWarehouse ?? null);
  // Đổi mã kho sang id cần danh mục kho (GET /warehouses, warehouse-warehouses:READ); thiếu thì
  // không gọi gì phía sau kho.
  const canResolveWarehouse = can(stockRead) && can(WAREHOUSE_PERMISSIONS.read);

  return (
    <>
      {can(stockRead) && (
        <StockOverviewSection
          sku={sku}
          canResolveWarehouse={canResolveWarehouse}
          warehouseCode={warehouseCode}
          onSelectWarehouse={fixedWarehouse ? () => undefined : setWarehouseCode}
          onlyWarehouse={fixedWarehouse !== undefined}
        />
      )}
      {can(reservationRead) && (
        <InventoryReservationsSection
          sku={sku}
          // Tab "Kho": mã kho của tab, luôn lọc. Ngoài tab: chỉ kho đã đổi được ở mục tồn (stock + danh mục READ).
          warehouseCode={fixedWarehouse ?? (canResolveWarehouse ? warehouseCode : null)}
          lockWarehouse={fixedWarehouse !== undefined}
        />
      )}
    </>
  );
}
