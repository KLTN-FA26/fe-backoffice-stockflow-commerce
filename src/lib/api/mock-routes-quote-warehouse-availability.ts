/**
 * Mock routes — the hint beside the quote's "Kho dự kiến xuất" (owner decision 2026-12-06, BE
 * `QuoteWarehouseAvailabilityController`). Chỉ dùng khi USE_MOCK=true.
 *
 * - POST /quotes/warehouse-availability {lines:[{sku, cartons}]} — `sales-quotes:UPDATE`; 400 VALIDATION_FAILED for 0 or
 *   more than 50 lines, a blank SKU or cartons outside 1..3000.
 * - GET /quotes/:id/warehouse-availability — `sales-quotes:UPDATE`; the quote's lines (accepted cartons once accepted)
 *   and `originWarehouse`; 404 NOT_FOUND.
 * Both: one option per ACTIVE warehouse of the warehouse store (the list the quote form picks from), by code; the four
 * m³ figures only for `warehouse-capacity:READ`, the two warnings always. Null fields are left out, as the BE does.
 *
 * ASSUMPTION (mock-only; the mock has no stock per warehouse and SKU): each SKU has 40 cartons at the first warehouse by
 * code, 20 at the second, none after — so "Đủ hàng" and "Có x/y thùng" both show; room as `mockCapacity`. The mock never
 * answers 409 CARTON_SPEC_MISSING (every mock SKU has a carton unit).
 */

import { QUOTE_PERMISSIONS, WAREHOUSE_CAPACITY_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { mockCapacity } from "./mock-order-shipping-warehouse";
import { findMockQuote, mockQuotes } from "./mock-quote-store";
import { bodyOf, fail, ok, pathParams, text } from "./mock-route-utils";
import { hasMockPermission } from "./mock-routes-order-schedule";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { MockWarehouse } from "./mock-warehouse-store";

const STOCK_BY_RANK = [40, 20] as const;
const MAX_LINES = 50;
const MAX_CARTONS = 3000;

interface AskedLine {
  lineId?: string;
  sku: string;
  cartons: number;
}

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");

const activeByCode = (): MockWarehouse[] =>
  [...getWarehouseStore().warehouses.values()]
    .filter((warehouse) => warehouse.status === "ACTIVE")
    .sort((a, b) => a.prefix.localeCompare(b.prefix));

const refOf = (warehouse: MockWarehouse) => ({
  warehouseId: warehouse.id,
  warehouseCode: warehouse.prefix,
  warehouseName: warehouse.name,
});

function optionsFor(lines: readonly AskedLine[], withRoom: boolean) {
  return activeByCode().map((warehouse, rank) => {
    const stock = STOCK_BY_RANK[rank] ?? 0;
    const availability = lines.map((line) => ({
      lineId: line.lineId ?? null,
      sku: line.sku,
      cartons: line.cartons,
      availableCartons: Math.min(line.cartons, stock),
    }));
    const lacking = availability.reduce((sum, a) => sum + a.cartons - a.availableCartons, 0);
    const { projectedFreeM3, pendingM3, freeIfAllApprovedM3, neededM3, ...warnings } = mockCapacity(
      rank,
      lacking,
    );
    return {
      ...refOf(warehouse),
      holdsEveryLine: lacking === 0,
      availableCartons: availability.reduce((sum, a) => sum + a.availableCartons, 0),
      lines: availability,
      ...(withRoom ? { projectedFreeM3, pendingM3, freeIfAllApprovedM3, neededM3 } : {}),
      ...warnings,
    };
  });
}

/** BE `LinesRequest` validation; `null` = valid. */
function invalidLines(raw: unknown): string | null {
  if (!Array.isArray(raw) || raw.length < 1) return "at least one line";
  if (raw.length > MAX_LINES) return "at most 50 lines";
  for (const item of raw as Record<string, unknown>[]) {
    if (!text(item?.sku)) return "sku is required";
    const cartons = item?.cartons;
    if (typeof cartons !== "number" || !Number.isInteger(cartons) || cartons < 1)
      return "cartons must be at least 1";
    if (cartons > MAX_CARTONS) return "cartons must be at most 3000";
  }
  return null;
}

/**
 * BE `Options.quotedWarehouse` of an order's shipping-warehouse options: the warehouse of the quote that became the
 * order, by name even when no longer active; `undefined` when the order is not from a quote or its quote names none.
 */
export function mockQuotedWarehouseOf(orderId: string) {
  const quote = mockQuotes().find((q) => q.convertedOrderId === orderId && q.originWarehouseId);
  const warehouse = quote?.originWarehouseId
    ? getWarehouseStore().warehouses.get(quote.originWarehouseId)
    : undefined;
  return warehouse ? refOf(warehouse) : undefined;
}

export function registerQuoteWarehouseAvailabilityMockRoutes(): void {
  registerMockRoute("POST", "/quotes/warehouse-availability", async (config) => {
    if (!(await hasMockPermission(QUOTE_PERMISSIONS.update))) return forbidden();
    const raw = bodyOf(config).lines;
    const invalid = invalidLines(raw);
    if (invalid)
      return fail(400, "VALIDATION_FAILED", "Invalid request data", [
        { field: "lines", message: invalid },
      ]);
    const lines = (raw as Record<string, unknown>[]).map((item) => ({
      sku: text(item.sku),
      cartons: Number(item.cartons),
    }));
    const withRoom = await hasMockPermission(WAREHOUSE_CAPACITY_PERMISSIONS.read);
    return ok({ warehouses: optionsFor(lines, withRoom) });
  });

  registerMockRoute("GET", "/quotes/:id/warehouse-availability", async (config) => {
    if (!(await hasMockPermission(QUOTE_PERMISSIONS.update))) return forbidden();
    const quote = findMockQuote(pathParams(config).id ?? "");
    if (!quote) return fail(404, "NOT_FOUND", "Resource not found");
    const lines = quote.lines.map((line) => ({
      lineId: line.id,
      sku: line.sku,
      cartons: line.acceptedCartons ?? line.cartons,
    }));
    const origin = quote.originWarehouseId
      ? getWarehouseStore().warehouses.get(quote.originWarehouseId)
      : undefined;
    const withRoom = await hasMockPermission(WAREHOUSE_CAPACITY_PERMISSIONS.read);
    return ok({
      quoteId: quote.id,
      originWarehouse: origin ? refOf(origin) : null,
      warehouses: optionsFor(lines, withRoom),
    });
  });
}
