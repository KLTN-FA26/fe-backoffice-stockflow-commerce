"use client";

import { textIncludes } from "@/lib/text-match";

import { INVENTORY_ITEM_COLUMNS as C, UI_LABELS } from "@/constants";
import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { COLUMN_FILTER_COPY } from "./constants";

import type { ReactNode } from "react";
import type { InventoryItemSummary } from "@/features/inventory-item/types";

export interface ItemColumnSearch {
  sku: string;
  barcode: string;
}

/** Dòng khớp ô lọc cột SKU / Mã vạch (rỗng = không lọc cột đó). */
export function matchesItemColumnSearch(
  row: InventoryItemSummary,
  filters: ItemColumnSearch,
): boolean {
  return textIncludes(row.sku, filters.sku) && textIncludes(row.barcode, filters.barcode);
}

/**
 * Nút lọc trên header bảng hồ sơ hàng tồn — mỗi cột một khoá URL riêng (`itemSku` / `itemBarcode`),
 * tách khỏi ô tìm chính (`q`). BE `GET /inventory/items` chỉ có một `q` (khớp SKU HOẶC mã vạch) nên
 * trang gửi chữ đó để thu hẹp rồi lọc đúng cột bằng `matchesItemColumnSearch`. Đơn vị tính không có
 * lọc cột: BE không tìm theo ĐVT, lọc FE chỉ thấy trang đang tải — gây hiểu sai.
 */
const IN = UI_LABELS.inventoryItem.inStock;
/** Giá trị duy nhất của lọc "còn hàng" (lọc hai trạng thái — data-table-mode-a §2). */
export const IN_STOCK = "inStock";
export const IN_STOCK_OPTIONS = [{ value: IN_STOCK, label: IN.option }];

export function itemHeaderFilters({
  sku,
  onSkuChange,
  barcode,
  onBarcodeChange,
  inStock,
}: ItemColumnSearch & {
  onSkuChange: (value: string) => void;
  onBarcodeChange: (value: string) => void;
  /** Lọc "chỉ SKU còn hàng" trên header cột Tồn — vắng khi không đọc được tồn. */
  inStock?: { value: boolean; onChange: (next: boolean) => void };
}): Partial<Record<string, ReactNode>> {
  return {
    ...(inStock
      ? {
          [C.ON_HAND]: (
            <HeaderOptionFilter
              label={IN.title.toLocaleLowerCase("vi")}
              value={inStock.value ? IN_STOCK : null}
              options={IN_STOCK_OPTIONS}
              onChange={(value) => inStock.onChange(value !== null)}
              searchPlaceholder={IN.search}
              emptyLabel={IN.empty}
            />
          ),
        }
      : {}),
    [C.SKU]: (
      <ColumnFilterButton
        label={COLUMN_FILTER_COPY.skuLabel}
        value={sku}
        placeholder={COLUMN_FILTER_COPY.skuPlaceholder}
        onChange={onSkuChange}
      />
    ),
    [C.BARCODE]: (
      <ColumnFilterButton
        label={COLUMN_FILTER_COPY.barcodeLabel}
        value={barcode}
        placeholder={COLUMN_FILTER_COPY.barcodePlaceholder}
        onChange={onBarcodeChange}
      />
    ),
  };
}
