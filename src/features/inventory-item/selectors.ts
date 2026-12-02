/**
 * Selector thuần của hồ sơ hàng tồn. Màn chỉ xem, logistics sửa ở biến thể sản phẩm (2026-12); số tồn tính ở feature
 * `inventory`.
 */

import type { InventoryItemSummary } from "./types";

/** Dòng danh sách đúng SKU (BE tìm `q` theo một phần SKU / mã vạch nên có thể trả cả SKU khác). */
export function findSummaryBySku(
  items: readonly InventoryItemSummary[] | undefined,
  sku: string,
): InventoryItemSummary | undefined {
  return items?.find((item) => item.sku === sku);
}
