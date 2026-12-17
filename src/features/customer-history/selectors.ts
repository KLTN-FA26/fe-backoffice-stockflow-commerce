/** Pure readings of the customer history answers (B3.2). */

import { ADMIN_ROUTES } from "@/constants";

import type { CustomerHistory, CustomerHistoryMargins, Sale } from "./types";

/** One sale of a SKU, a row of the margins table. */
export interface SaleRow extends Sale {
  key: string;
  sku: string;
}

/** The margins answer flattened, in the BE's order: SKU by SKU, newest sale first. */
export function saleRows(margins: CustomerHistoryMargins): SaleRow[] {
  return margins.skus.flatMap((entry) =>
    entry.sales.map((sale, index) => ({
      ...sale,
      sku: entry.sku,
      key: `${entry.sku}:${sale.orderNumber}:${index}`,
    })),
  );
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
