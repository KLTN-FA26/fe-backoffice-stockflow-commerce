/**
 * Mock routes of P6 (BE PR #680): the customer history card (`CustomerHistoryController`, `...MarginsController`). Same
 * answers and refusals as the BE, from the WF-02 order store and the cost store. Registered in the P6 slots of
 * `mock-routes-quote-round.ts`. "Báo giá lại" opens a pricing request since 18/12 (HOP-DONG-API §6.8): no
 * `POST /quotes/requotes` any more.
 */

import { CUSTOMER_HISTORY_PERMISSIONS } from "@/constants";

import { mockBandAt } from "./mock-cost-store";
import { orderNet, wf02Orders } from "./mock-contract-orders";
import { registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import { guarded, refuse } from "./mock-quote-refusal";
import { addDays, vnDay } from "./mock-quote-seed";
import { isUuidText, ok, pathParams, queryOf } from "./mock-route-utils";

import type { Wf02Order } from "./mock-contract-orders";
import type { AxiosRequestConfig } from "axios";

/** Orders sold (BE: contract signed, neither cancelled) — the WF-02 store's statuses past the contract. */
const SOLD = new Set(["PENDING_PAYMENT", "CONFIRMED", "READY_TO_FULFILL", "ON_HOLD"]);
const soldOrders = (customerId: string) =>
  wf02Orders()
    .filter((order) => order.customerId === customerId && SOLD.has(order.status))
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));

function customerOf(config: AxiosRequestConfig): string {
  const id = (pathParams(config).customerId ?? "").toLowerCase();
  if (!isUuidText(id)) refuse(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng");
  return id;
}

/** `skus` asked (repeated or comma-separated), else the SKUs sold most recently (at most 50). */
function askedSkus(config: AxiosRequestConfig, orders: Wf02Order[]): string[] {
  const asked = queryOf(config)
    .getAll("skus")
    .flatMap((value) => value.split(","))
    .map((sku) => sku.trim().toUpperCase())
    .filter(Boolean);
  if (asked.length > 100) refuse(400, "VALIDATION_FAILED", "Tối đa 100 SKU một lần");
  if (asked.length > 0) return [...new Set(asked)];
  return [...new Set(orders.flatMap((order) => order.lines.map((line) => line.sku)))].slice(0, 50);
}

const salesOf = (orders: Wf02Order[], sku: string) =>
  orders.flatMap((order) =>
    order.lines
      .filter((line) => line.sku.toUpperCase() === sku)
      .map((line) => ({ order, unitPrice: line.unitPrice, cartons: line.cartons })),
  );

function summary(config: AxiosRequestConfig) {
  const customerId = customerOf(config);
  const orders = soldOrders(customerId);
  const yearAgo = addDays(vnDay(), -365);
  return {
    customerId,
    completedOrders: orders.length,
    revenue12m: orders
      .filter((o) => o.placedAt.slice(0, 10) >= yearAgo)
      .reduce((s, o) => s + orderNet(o), 0),
    firstOrderAt: orders.at(-1)?.placedAt ?? null,
    latestOrderAt: orders[0]?.placedAt ?? null,
    overdueAmount: 0,
    hasOverdue: false,
    failedDeliveries: 0,
    returns: 0,
    skus: askedSkus(config, orders).map((sku) => {
      const last = salesOf(orders, sku)[0];
      return {
        sku,
        lastSoldUnitPrice: last?.unitPrice ?? null,
        lastSoldOn: last ? last.order.placedAt.slice(0, 10) : null,
        lastOrderNumber: last?.order.orderNumber ?? null,
      };
    }),
  };
}

function margins(config: AxiosRequestConfig) {
  const customerId = customerOf(config);
  const orders = soldOrders(customerId);
  return {
    customerId,
    skus: askedSkus(config, orders).map((sku) => ({
      sku,
      sales: salesOf(orders, sku)
        .slice(0, 20)
        .map(({ order, unitPrice, cartons }) => {
          const cost = mockBandAt(sku, cartons).band?.unitCost ?? null;
          return {
            orderNumber: order.orderNumber,
            soldOn: order.placedAt.slice(0, 10),
            unitPrice,
            costAtTheTime: cost,
            marginOnPrice:
              cost === null || unitPrice <= 0
                ? null
                : Math.round(((unitPrice - cost) * 10000) / unitPrice) / 100,
          };
        }),
    })),
  };
}

export function registerCustomerHistoryMockRoutes(): void {
  registerMockRoute(
    "GET",
    "/orders/customer-history/:customerId/margins",
    guarded((config) =>
      permissionGuard(CUSTOMER_HISTORY_PERMISSIONS.marginsRead, () => ok(margins(config))),
    ),
  );
  registerMockRoute(
    "GET",
    "/orders/customer-history/:customerId",
    guarded((config) =>
      permissionGuard(CUSTOMER_HISTORY_PERMISSIONS.read, () => ok(summary(config))),
    ),
  );
}
