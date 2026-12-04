/**
 * Mock `GET /orders/{orderId}/freight-margin` (pricing plan 2026-12-03 §5): the SHIPPING_FEE charged against the vehicle
 * budget of the send, in the numbers of the mock budget (two TRUCK_5T batches from the rental catalogue, contingency
 * 10 %). Under `reporting-freight-pnl:READ` (owner decision 2026-12-04 — ASSUMPTION: the BE moves the endpoint to that
 * code); the same figures for every order (the mock keeps no send snapshot per order).
 */

import { ORDER_FREIGHT_MARGIN_PATH } from "@/constants/labels-order-freight-margin";
import { FREIGHT_PNL_PERMISSIONS as P } from "@/constants/permissions";

import { registerMockRoute } from "./mock-adapter";
import { ok, pathParams } from "./mock-route-utils";
import { pricingGuard } from "./mock-routes-pricing";

const BATCHES = [
  { batchNo: 1, charged: 1_700_000, vehicleCost: 1_450_000, distanceFee: 1_650_000 },
  { batchNo: 2, charged: 1_500_000, vehicleCost: 1_450_000, distanceFee: 1_550_000 },
].map((batch) => {
  const vehicleBudget = Math.round(batch.vehicleCost * 1.1);
  return { ...batch, vehicleBudget, margin: batch.charged - vehicleBudget };
});

const sum = (pick: (batch: (typeof BATCHES)[number]) => number) =>
  BATCHES.reduce((total, batch) => total + pick(batch), 0);

export function registerOrderFreightMarginMockRoutes(): void {
  registerMockRoute("GET", `/orders/:id${ORDER_FREIGHT_MARGIN_PATH}`, (config) =>
    pricingGuard(P.read, () => {
      const vehicleBudget = sum((b) => b.vehicleBudget);
      const margin = sum((b) => b.charged) - vehicleBudget;
      return ok({
        orderId: pathParams(config).id ?? "",
        orderNumber: null,
        quoteId: null,
        quoteRevision: 1,
        budgetStatus: "PRICED",
        notPricedReason: null,
        contingencyPercent: 10,
        shippingFeeCharged: sum((b) => b.charged),
        vehicleCost: sum((b) => b.vehicleCost),
        vehicleBudget,
        distanceFee: sum((b) => b.distanceFee),
        margin,
        marginPercent: Math.round((margin * 10_000) / vehicleBudget) / 100,
        batches: BATCHES,
      });
    }),
  );
}
