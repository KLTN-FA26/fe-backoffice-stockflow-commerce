/** Pure readings of the customer history answers (B3.2). */

import { ADMIN_ROUTES } from "@/constants";

import type { CustomerHistory, CustomerHistoryMargins, LastSoldSku } from "./types";

/** One sale of a SKU with its cost at the time; a SKU never sold has the one row, with no sale in it. */
export interface SaleRow {
  key: string;
  sku: string;
  orderNumber: string | null;
  soldOn: string | null;
  unitPrice: number | null;
  costAtTheTime: number | null;
  marginOnPrice: number | null;
}

const lastSoldRow = (last: LastSoldSku): SaleRow => ({
  key: `${last.sku}:last`,
  sku: last.sku,
  orderNumber: last.lastOrderNumber,
  soldOn: last.lastSoldOn,
  unitPrice: last.lastSoldUnitPrice,
  costAtTheTime: null,
  marginOnPrice: null,
});

/**
 * The sales with their costs, in the BE's order: SKU by SKU, newest sale first. The BE lists a sale there only when a
 * quote priced it, so a SKU's last sale it leaves out, and a SKU never sold, come from the last prices.
 */
export function saleRows(
  margins: CustomerHistoryMargins,
  lastSold: readonly LastSoldSku[],
): SaleRow[] {
  const lastOf = new Map(lastSold.map((last) => [last.sku, last]));
  const priced = margins.skus.flatMap((entry) => {
    const last = lastOf.get(entry.sku);
    lastOf.delete(entry.sku);
    const sales = entry.sales.map((sale, index) => ({
      ...sale,
      sku: entry.sku,
      key: `${entry.sku}:${sale.orderNumber}:${index}`,
    }));
    const listed =
      !last ||
      (sales.length > 0 && last.lastOrderNumber == null) ||
      sales.some((sale) => sale.orderNumber === last.lastOrderNumber);
    return listed ? sales : [lastSoldRow(last), ...sales];
  });
  return [...priced, ...[...lastOf.values()].map(lastSoldRow)];
}

/** Nothing ever sold to the customer: no order, and no SKU with a last sale. */
export function neverSold(history: CustomerHistory): boolean {
  return history.completedOrders === 0 && history.skus.every((s) => s.lastSoldOn == null);
}

/**
 * The SKU filter's options: the customer's own SKUs when readable, the SKUs the unfiltered card shows, and those chosen -
 * deduplicated, case-insensitive (the BE normalises SKU codes), in that order.
 */
export function skuOptions(...groups: readonly (readonly string[])[]): string[] {
  const seen = new Map<string, string>();
  for (const sku of groups.flat()) {
    const key = sku.trim().toUpperCase();
    if (key && !seen.has(key)) seen.set(key, sku.trim());
  }
  return [...seen.values()];
}

/**
 * The BE answers order numbers only (no id), so a sale links to the order list searched by that number (`?q=`, the
 * list's search key, BE `GET /orders?search=`).
 */
export const orderSearchHref = (orderNumber: string) =>
  `${ADMIN_ROUTES.orders.list}?q=${encodeURIComponent(orderNumber)}`;
