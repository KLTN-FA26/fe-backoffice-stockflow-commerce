"use client";

import Link from "next/link";

import { STOCK_PACKAGE_PERMISSIONS } from "@/constants";
import { INVENTORY_LIMITS, INVENTORY_ROUTES } from "@/constants/inventory";
import { useCan } from "@/lib/auth";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import { useCartonLookup } from "../carton-queries";

/**
 * Thùng của một SKU trong một kho (BE `GET /inventory/stock-packages?sku=&warehouseId=`, #454) để gắn LPN vào từng dòng
 * tồn (`lpnOfStockRows`). Cần `inventory-stock-packages:READ` — thiếu quyền thì bảng không có cột LPN. Tải một trang tối
 * đa (`Pages.MAX_PAGE_SIZE`); vượt thì `truncated` để bảng nói rõ.
 */
export function useStockItemCartons(sku: string, warehouseId: string) {
  const canRead = useCan(STOCK_PACKAGE_PERMISSIONS.read);
  const query = useCartonLookup(
    { page: 0, size: INVENTORY_LIMITS.maxPageSize, sku, warehouseId },
    canRead,
  );
  const cartons = query.data?.items ?? [];
  return { canRead, cartons, truncated: (query.data?.totalElements ?? 0) > cartons.length };
}

/** Ô LPN của một dòng tồn: mã thùng dẫn sang trang chi tiết thùng; chưa ghép được thì "—". */
export function StockItemLpnCell({ lpn }: { lpn: string | undefined }) {
  if (!lpn) return <EmptyCell />;
  return (
    <Link href={INVENTORY_ROUTES.carton(lpn)} className={`${CELL.code} hover:underline`}>
      {lpn}
    </Link>
  );
}
