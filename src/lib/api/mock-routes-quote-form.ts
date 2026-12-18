/**
 * Mock routes of the quote form's package (P1, BE PR #680). Chỉ dùng khi USE_MOCK=true.
 *
 * - GET /quotes/lines/print-comparison?sku= (BE `SkuComparisonController.forQuoteLine`, `sales-quotes:READ`): the SKU
 *   beside the one its design revises, print only, no cost. 404 CUSTOMER_SKU_NOT_FOUND for a SKU the store does not
 *   hold.
 *
 * ASSUMPTION (mock-only): the demo SKUs revise no earlier design, so `parent` is null and the form shows no block - the
 * same answer the BE gives a SKU that revises nothing.
 */

import { QUOTE_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import { wf02Sku } from "./mock-quote-seed";
import { fail, ok, queryOf, validationFailed } from "./mock-route-utils";

export function lineComparisonOf(skuText: string) {
  const sku = skuText.trim();
  if (!sku) return validationFailed("sku", "Thiếu mã SKU.");
  const own = wf02Sku(sku);
  if (!own) return fail(404, "CUSTOMER_SKU_NOT_FOUND", "Không tìm thấy SKU riêng của khách.");
  return ok({
    current: {
      customerSkuId: own.id,
      sku: own.sku,
      name: own.name,
      status: own.status,
      print: null,
    },
    parent: null,
    parentPlateSets: [],
    differences: [],
  });
}

export function registerQuoteFormMockRoutes(): void {
  registerMockRoute("GET", "/quotes/lines/print-comparison", (config) =>
    permissionGuard(QUOTE_PERMISSIONS.read, () =>
      lineComparisonOf(queryOf(config).get("sku") ?? ""),
    ),
  );
}
