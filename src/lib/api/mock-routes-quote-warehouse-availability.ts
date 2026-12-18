/**
 * The quote's warehouse in the mock. `POST /quotes/warehouse-availability` and `GET /quotes/{id}/warehouse-availability`
 * are gone (HOP-DONG-API 2026-12-18 §6.8: the warehouse is the coordinator's plan on the pricing request, not a quote
 * field); only the order's `quotedWarehouse` still reads the warehouse the quote was drawn with. Chỉ dùng khi USE_MOCK=true.
 */

import { mockQuotes } from "./mock-quote-store";
import { getWarehouseStore } from "./mock-warehouse-store";

/**
 * BE `Options.quotedWarehouse` of an order's shipping-warehouse options: the warehouse of the quote that became the
 * order, by name even when no longer active; `undefined` when the order is not from a quote or its quote names none.
 */
export function mockQuotedWarehouseOf(orderId: string) {
  const quote = mockQuotes().find((q) => q.convertedOrderId === orderId && q.originWarehouseId);
  const warehouse = quote?.originWarehouseId
    ? getWarehouseStore().warehouses.get(quote.originWarehouseId)
    : undefined;
  return warehouse
    ? { warehouseId: warehouse.id, warehouseCode: warehouse.prefix, warehouseName: warehouse.name }
    : undefined;
}

/** Registers nothing (the endpoints are gone); kept until the WF-02 route list stops calling it. */
export function registerQuoteWarehouseAvailabilityMockRoutes(): void {}
