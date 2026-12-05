/**
 * Mock routes of the quote's shipping fee (HOP-DONG-API shipping-fee-2026-12-01 §3.3), so a draft can be estimated, sent
 * and converted with `NEXT_PUBLIC_USE_MOCK=true`:
 * - Q3 `POST /quote-shipping-estimates/budget` — deterministic estimate (`mock-quote-budget.ts`), stored with `quoteId`;
 * - Q4 `GET /quotes/{id}/shipping-estimates` — the newest estimate and the sent snapshots;
 * - `GET` / `POST /customers/{customerId}/addresses`, `PUT …/{addressId}` — the address book of the demo customers (VC-7;
 *   "Ghim ngay" puts a point on an address without one).
 * Validation as §1.2 / Q3 (400 VALIDATION_FAILED with field errors; 404 for an unknown quote, address or warehouse).
 */

import { registerMockRoute } from "./mock-adapter";
import {
  customerAddresses,
  createCustomerAddress,
  findCustomerAddress,
  updateCustomerAddress,
} from "./mock-quote-address-book";
import { computeBudget, estimatesOf, rememberBudget, splitOf } from "./mock-quote-budget";
import { mockDistanceFee } from "./mock-quote-distance-fee";
import { mockActor } from "./mock-quote-price-actions";
import { guarded, refuse, refuseInvalid, refuseNotFound } from "./mock-quote-refusal";
import { findMockQuote } from "./mock-quote-store";
import { bodyOf, isUuidText, ok, pathParams, text } from "./mock-route-utils";
import { pricingMock } from "./mock-pricing-store";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { AxiosRequestConfig } from "axios";
import type { MockBudgetInput } from "./mock-quote-budget";
import type { MockFieldError } from "./mock-quote-refusal";

const MAX_LINES = 50;
const MAX_LINE_CARTONS = 60_000;
const MAX_BATCHES = 20;

/** Q3 body → the run's input, refusing as the BE does (§1.2 rules 1–3, §1.7). */
function budgetInput(body: Record<string, unknown>): MockBudgetInput {
  const quoteId = text(body.quoteId) || null;
  const quote = quoteId ? findMockQuote(quoteId) : undefined;
  if (quoteId && !quote) refuseNotFound();
  const customerId = quote?.customerId ?? text(body.customerId);
  const warehouseId = text(body.originWarehouseId);
  if (!getWarehouseStore().warehouses.has(warehouseId))
    refuse(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
  const addressId = text(body.deliveryAddressId);
  const address = addressId ? findCustomerAddress(customerId, addressId) : undefined;
  if (addressId && !address) refuse(404, "ADDRESS_NOT_FOUND", "Không tìm thấy địa chỉ.");
  const provinceCode = address?.provinceCode ?? (text(body.deliveryProvinceCode) || null);
  const errors: MockFieldError[] = [];
  if (!provinceCode)
    errors.push({
      field: "deliveryAddressId",
      message: "Cần địa chỉ hoặc tỉnh / thành.",
      code: "NotNull",
    });
  const batches = typeof body.plannedDeliveryBatches === "number" ? body.plannedDeliveryBatches : 0;
  if (!Number.isInteger(batches) || batches < 1 || batches > MAX_BATCHES)
    errors.push({ field: "plannedDeliveryBatches", message: "1 đến 20", code: "Max" });
  const raw = Array.isArray(body.lines) ? body.lines : [];
  if (raw.length < 1 || raw.length > MAX_LINES)
    errors.push({ field: "lines", message: "1 đến 50 dòng", code: "Size" });
  const lines = raw.map((item, i) => {
    const line = item !== null && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const cartons = typeof line.cartons === "number" ? line.cartons : 0;
    if (!Number.isInteger(cartons) || cartons < 1 || cartons > MAX_LINE_CARTONS)
      errors.push({ field: `lines[${i}].cartons`, message: "1 đến 60.000 thùng", code: "Max" });
    const batchCartons = splitOf(line.batchCartons, cartons, Math.max(batches, 1));
    if (batchCartons.length !== batches || batchCartons.reduce((s, c) => s + c, 0) !== cartons)
      errors.push({
        field: `lines[${i}].batchCartons`,
        message: `Dòng ${i + 1}: số thùng các đợt không khớp.`,
        code: "BatchCartons",
      });
    return { sku: text(line.sku).toUpperCase(), cartons, batchCartons };
  });
  for (let k = 0; k < batches && errors.length === 0; k += 1)
    if (lines.every((line) => (line.batchCartons[k] ?? 0) === 0))
      errors.push({
        field: `batches[${k}]`,
        message: `Đợt ${k + 1} không có thùng nào.`,
        code: "BatchEmpty",
      });
  if (errors.length > 0) refuseInvalid("Dữ liệu ước tính chưa hợp lệ.", errors);
  return {
    quoteId,
    originWarehouseId: warehouseId,
    destination: address ? address.addressId : `province:${provinceCode ?? ""}`,
    provinceCode,
    hasAddress: !!address,
    batches,
    lines,
  };
}

const budgetRoute = guarded(async (config: AxiosRequestConfig) => {
  const body = bodyOf(config);
  const input = budgetInput(body);
  const actor = await mockActor();
  // Goong 04/12: the origin warehouse's departure point (set once at Freight settings); none → NO_ORIGIN.
  const origin = pricingMock.origins.get(input.originWarehouseId);
  const distanceShippingFee = mockDistanceFee(
    input,
    text(body.distanceBandCode),
    origin !== undefined && origin.latitude !== null,
  );
  const budget = {
    ...computeBudget(input, actor.name, distanceShippingFee.suggestedSurchargePerCarton),
    distanceShippingFee,
  };
  rememberBudget(budget);
  return ok(budget);
});

const customerIdOf = (config: AxiosRequestConfig) => {
  const id = pathParams(config).customerId ?? "";
  if (!isUuidText(id)) refuseNotFound();
  return id;
};

export function registerQuoteFreightMockRoutes(): void {
  registerMockRoute("POST", "/quote-shipping-estimates/budget", budgetRoute);
  registerMockRoute(
    "GET",
    "/quotes/:id/shipping-estimates",
    guarded((config) => {
      const id = pathParams(config).id ?? "";
      return findMockQuote(id) ? ok(estimatesOf(id)) : refuseNotFound();
    }),
  );
  registerMockRoute(
    "GET",
    "/customers/:customerId/addresses",
    guarded((config) => ok(customerAddresses(customerIdOf(config)))),
  );
  registerMockRoute(
    "POST",
    "/customers/:customerId/addresses",
    guarded((config) => ok(createCustomerAddress(customerIdOf(config), bodyOf(config)), 201)),
  );
  registerMockRoute(
    "PUT",
    "/customers/:customerId/addresses/:addressId",
    guarded((config) =>
      ok(
        updateCustomerAddress(
          customerIdOf(config),
          pathParams(config).addressId ?? "",
          bodyOf(config),
        ),
      ),
    ),
  );
}
